import { notFound } from "next/navigation";
import { exigirOrgPagina } from "@/lib/paginaOrg";
import { encontroPorId, ROTULO_STATUS } from "@/lib/encontros";
import { listaDoEncontro } from "@/lib/presencas";
import { PresencaJogo } from "@/components/PresencaJogo";
import { dataCurta, faixaHorario, hojeBrasilia } from "@/lib/datas";
import { urlDoSite } from "@/lib/site";
import { EncontroAgenda } from "@/components/EncontroAgenda";
import { BotaoCompartilhar } from "@/components/BotaoCompartilhar";
import { Abas } from "@/components/Abas";
import { JogadoresJogo } from "@/components/JogadoresJogo";
import { TimesJogo } from "@/components/TimesJogo";
import { estadoDoJogo } from "@/lib/jogo";
import { vagasDoEncontro } from "@/lib/vagas";
import { regrasEfetivas } from "@/lib/regras";
import { SemAcesso } from "@/components/SemAcesso";
import { Topo } from "@/components/ui";

type Aba = "lista" | "quadra" | "times" | "pagamentos";

// Tela do jogo, dividida por momento de decisão:
// Lista (antes do jogo) · Quadra (conferir chegada) · Pagamentos (avulsos).
export default async function Jogo({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ aba?: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const enc = await encontroPorId(id);
  if (!enc) notFound();
  const { permitido } = await exigirOrgPagina(enc.grupo_id);
  if (!permitido) return <SemAcesso />;
  const [lista, vagas, regras] = await Promise.all([listaDoEncontro(enc), vagasDoEncontro(enc), regrasEfetivas(enc)]);
  const cancelado = enc.status === "cancelado";
  const quando = `${dataCurta(enc.data)} · ${faixaHorario(enc.hora_inicio, enc.hora_fim)}`;

  // Aba padrão conforme o dia: antes do jogo = Lista; no dia = Quadra; depois = Pagamentos.
  const hoje = hojeBrasilia().data;
  const padrao: Aba = enc.status === "em_quadra" ? "times" : enc.data > hoje ? "lista" : enc.data === hoje ? "quadra" : "pagamentos";
  const q = (await searchParams).aba;
  const aba: Aba = q === "lista" || q === "quadra" || q === "times" || q === "pagamentos" ? q : padrao;
  const jogo = aba === "times" ? await estadoDoJogo(enc) : null;
  const itens = [...lista.confirmados, ...lista.semResposta, ...lista.naoVao];
  const pendentes = lista.confirmados.filter((i) => i.tipo === "avulso" && i.pagamento === "pendente").length;

  return (
    <main>
      <Topo voltar={`/org/grupos/${enc.grupo_id}`} />
      <p className="text-sm font-medium text-texto-2">{enc.grupo.nome}</p>
      <h1 className="mt-1 text-2xl font-bold tracking-tight">{dataCurta(enc.data)}</h1>

      <ul className="mb-5 mt-4">
        <EncontroAgenda
          id={enc.id}
          dataTexto={faixaHorario(enc.hora_inicio, enc.hora_fim)}
          horario={enc.local?.nome ?? ""}
          horaInicio={enc.hora_inicio}
          horaFim={enc.hora_fim}
          local={null}
          status={enc.status}
          statusRotulo={ROTULO_STATUS[enc.status]}
          motivo={enc.motivo_cancelamento}
        />
      </ul>

      {!cancelado && (
        <>
          <JogadoresJogo
            encontroId={enc.id}
            capacidade={vagas.capacidade}
            origem={regras.jogadores_por_jogo?.origem ?? null}
            sugestao={vagas.sugestao}
            restantes={vagas.restantes}
            reservadosFixos={vagas.reservadosFixos}
            avulsos={vagas.avulsosConfirmados}
            editavel={enc.status !== "encerrado"}
          />
          <Abas
            base={`/org/encontros/${enc.id}`}
            ativa={aba}
            abas={[
              { id: "lista", rotulo: "Lista", contador: lista.semResposta.length || undefined },
              { id: "quadra", rotulo: "Quadra" },
              { id: "times", rotulo: "Times" },
              { id: "pagamentos", rotulo: "Pagamentos", contador: pendentes || undefined },
            ]}
          />

          {aba === "lista" && (
            <section className="mb-6 rounded-bloco bg-superficie p-4">
              <p className="font-semibold">Mandar a lista no grupo</p>
              <p className="mb-3 text-sm text-texto-2">Cada um responde pelo link: vou ou não vou.</p>
              <BotaoCompartilhar titulo={enc.grupo.nome} texto={`${enc.grupo.nome} · ${quando}\nConfirme sua presença:`} url={`${urlDoSite()}/e/${enc.token_link}`} />
            </section>
          )}

          {aba === "times" && jogo && (
            <TimesJogo
              key={JSON.stringify([jogo.times.map((t) => [t.id, t.jogadores.length]), jogo.partidas.map((p) => [p.id, p.status])])}
              encontroId={enc.id}
              status={enc.status}
              presentes={lista.confirmados.filter((i) => i.chegou).length}
              porTime={Number(regras.jogadores_por_time?.valor) || 2}
              times={jogo.times}
              partidas={jogo.partidas}
            />
          )}

          {aba !== "times" && <PresencaJogo
            key={aba + JSON.stringify(itens.map((i) => [i.pessoaId, i.resposta, i.chegou, i.pagamento]))}
            encontroId={enc.id}
            itens={itens}
            editavel={enc.status !== "encerrado"}
            avulsosDoGrupo={lista.avulsosDoGrupo}
            aba={aba}
          />}
        </>
      )}
    </main>
  );
}
