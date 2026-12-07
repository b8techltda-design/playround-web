import { NextResponse } from "next/server";
import { erro, rota } from "@/lib/api";
import { exigirOrganizacao } from "@/lib/organizacao";
import { encontroPorId } from "@/lib/encontros";
import { iniciarProxima } from "@/lib/jogo";
import { comJogo } from "@/lib/rotaJogo";

// Começa a próxima partida pela fila do grupo.
export const POST = rota(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const enc = await encontroPorId(id);
  if (!enc) return erro(404, "Encontro não encontrado.");
  const org = await exigirOrganizacao(enc.grupo_id);
  return comJogo(async () => NextResponse.json({ partidaId: await iniciarProxima(enc, org.pessoa.id) }));
});
