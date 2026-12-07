import { NextResponse } from "next/server";
import { erro, rota } from "@/lib/api";
import { exigirOrganizacao } from "@/lib/organizacao";
import { encontroPorId } from "@/lib/encontros";
import { sortear } from "@/lib/jogo";
import { comJogo } from "@/lib/rotaJogo";

// Começa o jogo e sorteia os times com quem chegou (pode refazer antes do 1º ponto).
export const POST = rota(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const enc = await encontroPorId(id);
  if (!enc) return erro(404, "Encontro não encontrado.");
  await exigirOrganizacao(enc.grupo_id);
  return comJogo(async () => NextResponse.json(await sortear(enc)));
});
