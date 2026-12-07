import { notFound } from "next/navigation";
import { exigirOrgPagina } from "@/lib/paginaOrg";
import { encontroPorId, ROTULO_STATUS } from "@/lib/encontros";
import { listaDoEncontro } from "@/lib/presencas";
import { PresencaJogo } from "@/components/PresencaJogo";
import { dataCurta, faixaHorario } from "@/lib/datas";
import { urlDoSite } from "@/lib/site";
import { EncontroAgenda } from "@/components/EncontroAgenda";
import { BotaoCompartilhar } from "@/components/BotaoCompartilhar";
import { SemAcesso } from "@/components/SemAcesso";
import { Topo } from "@/components/ui";

// Tela do jogo: dados do encontro e quem já confirmou presença / fez check-in.
export default async function Jogo({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const enc = await encontroPorId(id);
  if (!enc) notFound();
  const { permitido } = await exigirOrgPagina(enc.grupo_id);
  if (!permitido) return <SemAcesso />;
  const lista = await listaDoEncontro(enc);
  const cancelado = enc.status === "cancelado";
  const quando = `${dataCurta(enc.data)} · ${faixaHorario(enc.hora_inicio, enc.hora_fim)}`;

  return (
    <main>
      <Topo voltar={`/org/grupos/${enc.grupo_id}`} />
      <p className="text-sm font-medium text-texto-2">{enc.grupo.nome}</p>
      <h1 className="mt-1 text-2xl font-bold tracking-tight">{dataCurta(enc.data)}</h1>

      <ul className="mt-4">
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
          <PresencaJogo
            key={JSON.stringify([...lista.confirmados, ...lista.semResposta, ...lista.naoVao].map((i) => [i.pessoaId, i.resposta, i.chegou, i.pagamento]))}
            encontroId={enc.id}
            itens={[...lista.confirmados, ...lista.semResposta, ...lista.naoVao]}
            editavel={enc.status !== "encerrado"}
            avulsosDoGrupo={lista.avulsosDoGrupo}
          />

          <h2 className="mb-1 mt-8 text-lg font-bold">Link deste jogo</h2>
          <p className="mb-3 text-sm text-texto-2">Mande no grupo do WhatsApp.</p>
          <BotaoCompartilhar titulo={enc.grupo.nome} texto={`${enc.grupo.nome} · ${quando}`} url={`${urlDoSite()}/e/${enc.token_link}`} />
        </>
      )}
    </main>
  );
}
