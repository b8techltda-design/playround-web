import { notFound } from "next/navigation";
import { exigirOrgPagina } from "@/lib/paginaOrg";
import { grupoPorId } from "@/lib/grupos";
import { garantirEncontros, listarAgendas, listarEncontros, ROTULO_STATUS } from "@/lib/encontros";
import { dataCurta, faixaHorario, hojeBrasilia, nomeDia } from "@/lib/datas";
import { urlDoSite } from "@/lib/site";
import { resumoDosEncontros, textoResumo } from "@/lib/presencas";
import { db } from "@/lib/supabase/admin";
import { EncontroAgenda } from "@/components/EncontroAgenda";
import { BotaoCompartilhar } from "@/components/BotaoCompartilhar";
import { NovoJogo } from "@/components/NovoJogo";
import { Repeticoes } from "@/components/Repeticoes";
import { OpcoesGrupo } from "@/components/OpcoesGrupo";
import { SemAcesso } from "@/components/SemAcesso";
import { Bloco, LinkBotao, Topo } from "@/components/ui";
import { Abas } from "@/components/Abas";
import { pendentesDoGrupo } from "@/lib/financeiro";
import { reais } from "@/lib/dinheiro";

type Aba = "jogos" | "convidar" | "dinheiro" | "ajustes";

export default async function Agenda({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ aba?: string }> }) {
  const { id } = await params;
  const q = (await searchParams).aba;
  const aba: Aba = q === "convidar" || q === "dinheiro" || q === "ajustes" ? q : "jogos";
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { permitido } = await exigirOrgPagina(id);
  if (!permitido) return <SemAcesso />;
  const grupo = await grupoPorId(id);
  if (!grupo) notFound();
  await garantirEncontros(id);
  const [encontros, agendas, { data: locais }] = await Promise.all([
    listarEncontros(id),
    listarAgendas(id),
    db().from("local").select("id,nome").eq("grupo_id", id).order("nome"),
  ]);
  const resumos = await resumoDosEncontros(encontros.map((e) => e.id));
  const proximo = encontros.find((e) => e.status !== "cancelado");
  const site = urlDoSite();
  const ativa = agendas.find((a) => a.ativa);

  const pendentes = aba === "dinheiro" ? await pendentesDoGrupo(id) : [];

  return (
    <main>
      <Topo voltar="/org" />
      <p className="text-sm font-medium text-texto-2">{grupo.modalidade?.nome}{grupo.homologacao ? " · homologação" : ""}</p>
      <h1 className="mb-4 mt-1 text-2xl font-bold tracking-tight">{grupo.nome}</h1>

      <Abas
        base={`/org/grupos/${id}`}
        ativa={aba}
        abas={[
          { id: "jogos", rotulo: "Jogos" },
          { id: "convidar", rotulo: "Convidar" },
          { id: "dinheiro", rotulo: "Dinheiro" },
          { id: "ajustes", rotulo: "Ajustes" },
        ]}
      />

      {aba === "jogos" && (
        <>
          <NovoJogo
            grupoId={id}
            locais={locais ?? []}
            hoje={hojeBrasilia().data}
            padrao={ativa ? { horaInicio: ativa.hora_inicio.slice(0, 5), horaFim: ativa.hora_fim.slice(0, 5) } : undefined}
          />
          <h2 className="mb-1 mt-6 text-lg font-bold">Próximas 8 semanas</h2>
          <p className="mb-3 text-sm text-texto-2">Toque num jogo para ver a lista e conferir quem chegou.</p>
          {encontros.length === 0 && (
            <p className="rounded-bloco bg-superficie p-4 text-sm text-texto-2">Nenhum jogo agendado. Toque em "Novo jogo".</p>
          )}
          <ul className="space-y-3">
            {encontros.map((e) => (
              <EncontroAgenda
                key={e.id}
                id={e.id}
                dataTexto={dataCurta(e.data)}
                horario={faixaHorario(e.hora_inicio, e.hora_fim)}
                horaInicio={e.hora_inicio}
                horaFim={e.hora_fim}
                local={e.local?.nome ?? null}
                status={e.status}
                statusRotulo={ROTULO_STATUS[e.status]}
                motivo={e.motivo_cancelamento}
                abrir
                resumo={e.status === "cancelado" ? undefined : `${e.agenda_id ? "" : "Jogo avulso · "}${textoResumo(resumos.get(e.id))}`}
              />
            ))}
          </ul>
        </>
      )}

      {aba === "convidar" && (
        <div className="space-y-6">
          {proximo && (
            <section className="rounded-bloco bg-superficie p-4">
              <p className="font-semibold">Lista do próximo jogo</p>
              <p className="mb-3 text-sm text-texto-2">{dataCurta(proximo.data)} · {faixaHorario(proximo.hora_inicio, proximo.hora_fim)}. Cada um responde vou ou não vou pelo link.</p>
              <BotaoCompartilhar
                titulo={grupo.nome}
                texto={`${grupo.nome} · ${dataCurta(proximo.data)} · ${faixaHorario(proximo.hora_inicio, proximo.hora_fim)}\nConfirme sua presença:`}
                url={`${site}/e/${proximo.token_link}`}
              />
            </section>
          )}
          <section className="rounded-bloco bg-superficie p-4">
            <p className="font-semibold">Convite para fixos</p>
            <p className="mb-3 text-sm text-texto-2">Quem abrir este link entra sozinho no grupo como fixo e divide a quadra.</p>
            <BotaoCompartilhar titulo={`Convite: ${grupo.nome}`} texto={`Entre no grupo ${grupo.nome} pelo PlayRound:`} url={`${site}/convite/${grupo.token_convite}`} />
          </section>
          <p className="text-sm text-texto-2">Avulsos não precisam de convite: quem abrir o link de um jogo e confirmar entra como avulso.</p>
        </div>
      )}

      {aba === "dinheiro" && (
        <div className="space-y-4">
          <Bloco>
            <p className="font-semibold">Financeiro do mês</p>
            <p className="mb-3 text-sm text-texto-2">Valor de cada fixo, crédito dos avulsos e fechamento do mês.</p>
            <LinkBotao href={`/org/grupos/${id}/financeiro`} variante="secundario" className="bg-fundo">Abrir financeiro</LinkBotao>
          </Bloco>
          <Bloco>
            <p className="flex items-baseline justify-between font-semibold">
              <span>Avulsos a receber</span>
              <span className={pendentes.length ? "text-pendente" : "text-texto-2"}>{reais(pendentes.reduce((s, p) => s + p.valorCentavos, 0))}</span>
            </p>
            <p className="text-sm text-texto-2">{pendentes.length ? `${pendentes.length} pagamento(s) pendente(s). Detalhes no financeiro.` : "Ninguém devendo."}</p>
          </Bloco>
          <Bloco>
            <p className="font-semibold">Valores do grupo</p>
            <p className="mb-3 text-sm text-texto-2">Valor do avulso por jogo e valor mensal de cada quadra.</p>
            <LinkBotao href={`/org/grupos/${id}/configuracoes`} variante="secundario" className="bg-fundo">Editar valores</LinkBotao>
          </Bloco>
        </div>
      )}

      {aba === "ajustes" && (
        <div>
          <h2 className="mb-1 text-lg font-bold">Repetição semanal</h2>
          <p className="mb-3 text-sm text-texto-2">Jogos que entram sozinhos na agenda toda semana.</p>
          <Repeticoes
            itens={agendas.map((a) => ({
              id: a.id,
              texto: `Toda ${nomeDia(a.dia_semana).toLowerCase()}, ${faixaHorario(a.hora_inicio, a.hora_fim)}`,
              local: a.local?.nome ?? null,
              ativa: a.ativa,
            }))}
          />
          <h2 id="opcoes" className="mb-3 mt-10 scroll-mt-24 text-lg font-bold">Sair ou excluir</h2>
          <OpcoesGrupo grupoId={id} nome={grupo.nome} podeExcluir />
        </div>
      )}
    </main>
  );
}
