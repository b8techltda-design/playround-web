import { NextResponse } from "next/server";
import { erro, rota } from "@/lib/api";
import { exigirOrganizacao } from "@/lib/organizacao";
import { encontroPorId } from "@/lib/encontros";
import { regrasEfetivas, descrever } from "@/lib/regras";

// Diagnóstico: regra efetiva do encontro com a origem de cada valor.
export const GET = rota(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const enc = await encontroPorId(id);
  if (!enc) return erro(404, "Encontro não encontrado.");
  await exigirOrganizacao(enc.grupo_id);
  const regras = await regrasEfetivas(enc);
  return NextResponse.json({
    encontro: { id: enc.id, data: enc.data },
    regras: Object.values(regras).map((r) => ({ ...r, descricao: descrever(r) })),
  });
});
