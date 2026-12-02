import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { encontroPorToken, ROTULO_STATUS } from "@/lib/encontros";
import { dataCurta, faixaHorario } from "@/lib/datas";
import { pessoaDaSessao } from "@/lib/sessao";
import { FormAcesso } from "@/components/FormAcesso";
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
    : e.local?.nome ?? "PlayRound";
  return { title: { absolute: titulo }, description: descricao, openGraph: { title: titulo, description: descricao } };
}

export default async function EncontroPublico({ params }: P) {
  const { token } = await params;
  const e = await encontroPorToken(token);
  if (!e) notFound();
  const identificado = !!(await pessoaDaSessao());
  return (
    <main>
      <Topo />
      <p className="text-sm font-medium text-texto-2">{e.grupo.nome}</p>
      <h1 className="mt-1 text-2xl font-bold tracking-tight">{dataCurta(e.data)}</h1>
      <Bloco className="mt-4 space-y-1">
        <p className="text-lg font-semibold">{faixaHorario(e.hora_inicio, e.hora_fim)}</p>
        {e.local && <p className="text-texto-2">{e.local.nome}</p>}
        <Status status={e.status} rotulo={ROTULO_STATUS[e.status]} />
        {e.status === "cancelado" && e.motivo_cancelamento && <p className="text-sm">Motivo: {e.motivo_cancelamento}</p>}
      </Bloco>
      <div className="mt-6">
        {identificado ? (
          <LinkBotao href="/inicio">Ver meus jogos</LinkBotao>
        ) : (
          <>
            <p className="mb-4 text-texto-2">Para acompanhar este jogo, informe seu nome e celular.</p>
            <FormAcesso endpoint={`/api/e/${token}`} destino={`/inicio`} botao="Continuar" />
          </>
        )}
      </div>
    </main>
  );
}
