import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { encontroPorToken, ROTULO_STATUS } from "@/lib/encontros";
import { dataCurta, faixaHorario } from "@/lib/datas";
import { pessoaDaSessao } from "@/lib/sessao";
import { buscarPessoa } from "@/lib/pessoas";
import { listaDoEncontro } from "@/lib/presencas";
import { prazoAberto } from "@/lib/resposta";
import { reais } from "@/lib/dinheiro";
import { db } from "@/lib/supabase/admin";
import { vagasDoEncontro } from "@/lib/vagas";
import { FormAcesso } from "@/components/FormAcesso";
import { RespostaJogador } from "@/components/RespostaJogador";
import { PlacarAoVivo } from "@/components/PlacarAoVivo";
import { Bloco, LinkBotao, Status, Topo } from "@/components/ui";

type P = { params: Promise<{ token: string }> };

export const dynamic = "force-dynamic";

// Prévia do WhatsApp: "Vôlei de quarta · Quarta, 9/12 · 20h às 22h"
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const e = await encontroPorToken((await params).token);
  if (!e) return { title: "Encontro" };
  const titulo = `${e.grupo.nome} · ${dataCurta(e.data)} · ${faixaHorario(e.hora_inicio, e.hora_fim)}`;
  const descricao = e.status === "cancelado"
    ? `Cancelado${e.motivo_cancelamento ? `: ${e.motivo_cancelamento}` : ""}`
    : `${e.local?.nome ? `${e.local.nome} · ` : ""}Confirme sua presença`;
  return { title: { absolute: titulo }, description: descricao, openGraph: { title: titulo, description: descricao } };
}

export default async function EncontroPublico({ params }: P) {
  const { token } = await params;
  const e = await encontroPorToken(token);
  if (!e) notFound();
  const pessoaId = await pessoaDaSessao();
  const pessoa = pessoaId ? await buscarPessoa(pessoaId) : null;

  const cabecalho = (
    <>
      <p className="text-sm font-medium text-texto-2">{e.grupo.nome}</p>
      <h1 className="mt-1 text-2xl font-bold tracking-tight">{dataCurta(e.data)}</h1>
      <Bloco className="mt-4 space-y-1">
        <p className="text-lg font-semibold">{faixaHorario(e.hora_inicio, e.hora_fim)}</p>
        {e.local && <p className="text-texto-2">{e.local.nome}{e.local.endereco ? ` · ${e.local.endereco}` : ""}</p>}
        <Status status={e.status} rotulo={ROTULO_STATUS[e.status]} />
        {e.status === "cancelado" && e.motivo_cancelamento && <p className="text-sm">Motivo: {e.motivo_cancelamento}</p>}
      </Bloco>
    </>
  );

  if (!pessoa) {
    return (
      <main>
        <Topo />
        {cabecalho}
        <div className="mt-6">
          <p className="mb-4 text-texto-2">Para confirmar presença, informe seu nome e celular. É só na primeira vez.</p>
          <FormAcesso endpoint={`/api/e/${token}`} destino={`/e/${token}`} botao="Continuar" />
        </div>
      </main>
    );
  }

  const [lista, aberto, { data: minha }, { data: membro }] = await Promise.all([
    listaDoEncontro({ id: e.id, grupo_id: e.grupo.id }),
    prazoAberto({ id: e.id, grupo_id: e.grupo.id, data: e.data, hora_inicio: e.hora_inicio, status: e.status }),
    db().from("presenca").select("resposta, tipo, pagamento, valor_centavos").eq("encontro_id", e.id).eq("pessoa_id", pessoa.id).maybeSingle(),
    db().from("membro").select("papel, ativo, situacao").eq("grupo_id", e.grupo.id).eq("pessoa_id", pessoa.id).maybeSingle(),
  ]);
  const resposta = (minha?.resposta ?? "sem_resposta") as "vou" | "nao_vou" | "sem_resposta";
  const cancelado = e.status === "cancelado";
  const ehMembro = !!membro?.ativo && membro.situacao === "aprovado";
  const pendente = membro?.situacao === "pendente";
  const { data: grupoInfo } = await db().from("grupo").select("acesso").eq("id", e.grupo.id).single();
  const fechado = grupoInfo?.acesso === "fechado";
  const avulsoAqui = !ehMembro || membro?.papel === "avulso";
  const vagas = avulsoAqui && !cancelado ? await vagasDoEncontro({ id: e.id, grupo_id: e.grupo.id }) : null;
  const esgotado = vagas?.restantes === 0 && resposta !== "vou";

  return (
    <main>
      <Topo />
      {cabecalho}

      {!cancelado && e.status !== "em_quadra" && e.status !== "encerrado" && (
        <section className="mt-6">
          <h2 className="mb-1 text-lg font-bold">{pessoa.nome.split(" ")[0]}, você vai?</h2>
          {pendente && (
            <p className="mb-3 text-sm font-medium text-pendente">Seu pedido para entrar no grupo está aguardando a organização. Sua resposta fica guardada e passa a valer quando for aprovada.</p>
          )}
          {!ehMembro && !pendente && (
            <p className="mb-3 text-sm text-texto-2">
              {fechado
                ? "Este grupo é fechado. Ao confirmar, você pede para entrar como avulso e a organização aprova."
                : "Você ainda não é do grupo. Ao confirmar, entra como avulso."}
            </p>
          )}
          {vagas && vagas.restantes !== null && (
            <p className={`mb-3 text-sm font-medium ${esgotado ? "text-erro" : "text-texto-2"}`}>
              {esgotado
                ? "As vagas deste jogo acabaram."
                : `${vagas.restantes} ${vagas.restantes === 1 ? "vaga disponível" : "vagas disponíveis"}${vagas.capacidade ? ` · ${vagas.capacidade} jogadores por jogo` : ""}.`}
            </p>
          )}
          <div className={ehMembro ? "mt-3" : ""}>
            <RespostaJogador token={token} resposta={resposta} prazoAberto={aberto} bloqueio={esgotado && aberto ? "Procure outro jogo na busca do PlayRound." : undefined} />
          </div>
          {aberto && <p className="mt-2 text-xs text-texto-2">Dá para mudar a resposta até o início do jogo.</p>}
          {minha?.tipo === "avulso" && resposta === "vou" && minha.valor_centavos > 0 && (
            <p className={`mt-3 text-sm font-medium ${minha.pagamento === "pago" ? "text-texto-2" : "text-pendente"}`}>
              {minha.pagamento === "pago" ? `Pagamento de ${reais(minha.valor_centavos)} recebido.` : `Valor do avulso: ${reais(minha.valor_centavos)}. Acerte com a organização.`}
            </p>
          )}
        </section>
      )}

      {ehMembro && (e.status === "em_quadra" || e.status === "encerrado") && <PlacarAoVivo token={token} />}

      {!cancelado && ehMembro && (
        <section className="mt-8">
          <h2 className="mb-2 flex items-baseline justify-between text-lg font-bold">
            <span>Confirmados</span>
            <span className="text-sm font-semibold text-texto-2">{lista.confirmados.length}</span>
          </h2>
          {lista.confirmados.length === 0 ? (
            <p className="rounded-bloco bg-superficie p-4 text-sm text-texto-2">Ninguém confirmou ainda. Seja o primeiro.</p>
          ) : (
            <ol className="divide-y divide-linha rounded-bloco bg-superficie">
              {lista.confirmados.map((i, n) => (
                <li key={i.pessoaId} className="flex min-h-12 items-center gap-3 px-4 py-2">
                  <span className="w-5 shrink-0 text-right text-sm text-texto-2">{n + 1}</span>
                  <span className={`font-medium ${i.pessoaId === pessoa.id ? "underline underline-offset-4" : ""}`}>{i.nome}</span>
                  {i.tipo === "avulso" && <span className="text-xs text-texto-2">avulso</span>}
                </li>
              ))}
            </ol>
          )}
          <p className="mt-2 text-sm text-texto-2">
            {lista.naoVao.length} não {lista.naoVao.length === 1 ? "vai" : "vão"} · {lista.semResposta.length} sem resposta
          </p>
        </section>
      )}

      <div className="mt-8">
        <LinkBotao href="/inicio" variante="secundario">Meus próximos jogos</LinkBotao>
      </div>
    </main>
  );
}
