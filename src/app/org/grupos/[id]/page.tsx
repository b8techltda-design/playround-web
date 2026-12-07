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
import { LinkBotao, Topo } from "@/components/ui";

export default async function Agenda({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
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

  return (
    <main>
      <Topo voltar="/org" />
      <p className="text-sm font-medium text-texto-2">{grupo.modalidade?.nome}{grupo.homologacao ? " · homologação" : ""}</p>
      <h1 className="mt-1 text-2xl font-bold tracking-tight">{grupo.nome}</h1>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <LinkBotao href={`/org/grupos/${id}/financeiro`} variante="secundario">Financeiro</LinkBotao>
        <LinkBotao href={`/org/grupos/${id}/configuracoes`} variante="secundario">Valores</LinkBotao>
      </div>

      <div className="mt-3">
        <NovoJogo
          grupoId={id}
          locais={locais ?? []}
          hoje={hojeBrasilia().data}
          padrao={ativa ? { horaInicio: ativa.hora_inicio.slice(0, 5), horaFim: ativa.hora_fim.slice(0, 5) } : undefined}
        />
      </div>

      <h2 className="mb-3 mt-8 text-lg font-bold">Agenda</h2>
      {encontros.length === 0 && (
        <p className="rounded-bloco bg-superficie p-4 text-sm text-texto-2">Nenhum jogo nas próximas 8 semanas. Toque em "Novo jogo".</p>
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

      <h2 className="mb-1 mt-8 text-lg font-bold">Repetição semanal</h2>
      <p className="mb-3 text-sm text-texto-2">Jogos que entram sozinhos na agenda toda semana.</p>
      <Repeticoes
        itens={agendas.map((a) => ({
          id: a.id,
          texto: `Toda ${nomeDia(a.dia_semana).toLowerCase()}, ${faixaHorario(a.hora_inicio, a.hora_fim)}`,
          local: a.local?.nome ?? null,
          ativa: a.ativa,
        }))}
      />

      {proximo && (
        <>
          <h2 className="mb-1 mt-8 text-lg font-bold">Link do próximo jogo</h2>
          <p className="mb-3 text-sm text-texto-2">Mande no grupo do WhatsApp.</p>
          <BotaoCompartilhar
            titulo={grupo.nome}
            texto={`${grupo.nome} · ${dataCurta(proximo.data)} · ${faixaHorario(proximo.hora_inicio, proximo.hora_fim)}`}
            url={`${site}/e/${proximo.token_link}`}
          />
        </>
      )}

      <h2 className="mb-1 mt-8 text-lg font-bold">Convite para fixos</h2>
      <p className="mb-3 text-sm text-texto-2">Quem abrir este link entra sozinho no grupo como fixo.</p>
      <BotaoCompartilhar titulo={`Convite: ${grupo.nome}`} texto={`Entre no grupo ${grupo.nome} pelo PlayRound:`} url={`${site}/convite/${grupo.token_convite}`} />

      <h2 id="opcoes" className="mb-3 mt-10 scroll-mt-6 text-lg font-bold">Opções do grupo</h2>
      <OpcoesGrupo grupoId={id} nome={grupo.nome} podeExcluir />
    </main>
  );
}
