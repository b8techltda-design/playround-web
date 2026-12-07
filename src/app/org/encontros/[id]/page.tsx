import { notFound } from "next/navigation";
import { exigirOrgPagina } from "@/lib/paginaOrg";
import { encontroPorId, ROTULO_STATUS } from "@/lib/encontros";
import { listaDoEncontro, type ItemPresenca } from "@/lib/presencas";
import { dataCurta, faixaHorario } from "@/lib/datas";
import { urlDoSite } from "@/lib/site";
import { EncontroAgenda } from "@/components/EncontroAgenda";
import { BotaoCompartilhar } from "@/components/BotaoCompartilhar";
import { SemAcesso } from "@/components/SemAcesso";
import { Topo } from "@/components/ui";

const TIPO: Record<ItemPresenca["tipo"], string> = { organizacao: "Organização", fixo: "Fixo", avulso: "Avulso" };

function Lista({ titulo, itens, vazio, numerar }: { titulo: string; itens: ItemPresenca[]; vazio: string; numerar?: boolean }) {
  return (
    <section className="mt-6">
      <h2 className="mb-2 flex items-baseline justify-between text-lg font-bold">
        <span>{titulo}</span>
        <span className="text-sm font-semibold text-texto-2">{itens.length}</span>
      </h2>
      {itens.length === 0 ? (
        <p className="rounded-bloco bg-superficie p-4 text-sm text-texto-2">{vazio}</p>
      ) : (
        <ul className="divide-y divide-linha rounded-bloco bg-superficie">
          {itens.map((i, n) => (
            <li key={i.pessoaId} className="flex min-h-12 items-center justify-between gap-3 px-4 py-2.5">
              <div className="flex min-w-0 items-center gap-3">
                {numerar && <span className="w-5 shrink-0 text-right text-sm text-texto-2">{n + 1}</span>}
                <div className="min-w-0">
                  <p className="truncate font-medium">{i.nome}</p>
                  <p className="text-xs text-texto-2">{TIPO[i.tipo]}</p>
                </div>
              </div>
              <div className="shrink-0 text-right text-xs font-semibold">
                {i.chegou && <p className="text-texto">Chegou</p>}
                {i.pagamento === "pendente" && <p className="text-pendente">Pagamento pendente</p>}
                {i.pagamento === "pago" && <p className="text-texto-2">Pago</p>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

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
          <div className="mt-4 grid grid-cols-3 gap-3 text-center">
            {[
              { n: lista.confirmados.length, t: "confirmados" },
              { n: lista.chegaram, t: "chegaram" },
              { n: lista.semResposta.length, t: "sem resposta" },
            ].map((c) => (
              <div key={c.t} className="rounded-bloco bg-superficie px-2 py-3">
                <p className="text-2xl font-bold">{c.n}</p>
                <p className="text-xs text-texto-2">{c.t}</p>
              </div>
            ))}
          </div>

          <Lista titulo="Confirmados" itens={lista.confirmados} numerar vazio="Ninguém confirmou ainda. A confirmação pelo link chega na próxima etapa." />
          <Lista titulo="Sem resposta" itens={lista.semResposta} vazio="Todos já responderam." />
          {lista.naoVao.length > 0 && <Lista titulo="Não vão" itens={lista.naoVao} vazio="" />}

          <h2 className="mb-1 mt-8 text-lg font-bold">Link deste jogo</h2>
          <p className="mb-3 text-sm text-texto-2">Mande no grupo do WhatsApp.</p>
          <BotaoCompartilhar titulo={enc.grupo.nome} texto={`${enc.grupo.nome} · ${quando}`} url={`${urlDoSite()}/e/${enc.token_link}`} rotulo="Compartilhar jogo" />
        </>
      )}
    </main>
  );
}
