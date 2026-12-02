import { notFound } from "next/navigation";
import { exigirOrgPagina } from "@/lib/paginaOrg";
import { grupoPorId } from "@/lib/grupos";
import { garantirEncontros, listarEncontros, ROTULO_STATUS } from "@/lib/encontros";
import { dataCurta, faixaHorario } from "@/lib/datas";
import { urlDoSite } from "@/lib/site";
import { EncontroAgenda } from "@/components/EncontroAgenda";
import { BotaoCompartilhar } from "@/components/BotaoCompartilhar";
import { SemAcesso } from "@/components/SemAcesso";
import { Topo } from "@/components/ui";

export default async function Agenda({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { permitido } = await exigirOrgPagina(id);
  if (!permitido) return <SemAcesso />;
  const grupo = await grupoPorId(id);
  if (!grupo) notFound();
  await garantirEncontros(id);
  const encontros = await listarEncontros(id);
  const site = urlDoSite();
  return (
    <main>
      <Topo voltar="/org" />
      <p className="text-sm font-medium text-texto-2">{grupo.modalidade?.nome}{grupo.homologacao ? " · homologação" : ""}</p>
      <h1 className="mt-1 text-2xl font-bold tracking-tight">{grupo.nome}</h1>

      <h2 className="mb-3 mt-8 text-lg font-bold">Agenda</h2>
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
          />
        ))}
      </ul>

      {encontros[0] && (
        <>
          <h2 className="mb-1 mt-8 text-lg font-bold">Link do próximo jogo</h2>
          <p className="mb-3 text-sm text-texto-2">Mande no grupo do WhatsApp.</p>
          <BotaoCompartilhar
            titulo={grupo.nome}
            texto={`${grupo.nome} · ${dataCurta(encontros[0].data)} · ${faixaHorario(encontros[0].hora_inicio, encontros[0].hora_fim)}`}
            url={`${site}/e/${encontros[0].token_link}`}
            rotulo="Compartilhar próximo jogo"
          />
        </>
      )}

      <h2 className="mb-1 mt-8 text-lg font-bold">Convite para fixos</h2>
      <p className="mb-3 text-sm text-texto-2">Quem abrir este link entra sozinho no grupo como fixo.</p>
      <BotaoCompartilhar titulo={`Convite: ${grupo.nome}`} url={`${site}/convite/${grupo.token_convite}`} rotulo="Compartilhar convite" />
    </main>
  );
}
