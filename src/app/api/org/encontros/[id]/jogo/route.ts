import { NextResponse } from "next/server";
import { erro, rota } from "@/lib/api";
import { exigirOrganizacao } from "@/lib/organizacao";
import { encontroPorId } from "@/lib/encontros";
import { estadoDoJogo } from "@/lib/jogo";

export const dynamic = "force-dynamic";

// Estado do jogo: times, partidas e placar.
export const GET = rota(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const enc = await encontroPorId(id);
  if (!enc) return erro(404, "Encontro não encontrado.");
  await exigirOrganizacao(enc.grupo_id);
  return NextResponse.json(await estadoDoJogo(enc));
});
