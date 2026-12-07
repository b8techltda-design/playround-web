import { NextResponse } from "next/server";
import { erro, rota } from "@/lib/api";
import { exigirOrganizacao } from "@/lib/organizacao";
import { encontroPorId } from "@/lib/encontros";
import { encerrarJogo } from "@/lib/jogo";

// Encerra o jogo do dia.
export const POST = rota(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const enc = await encontroPorId(id);
  if (!enc) return erro(404, "Encontro não encontrado.");
  await exigirOrganizacao(enc.grupo_id);
  await encerrarJogo(enc);
  return NextResponse.json({ ok: true });
});
