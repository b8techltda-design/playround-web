import { NextResponse } from "next/server";
import { rota, erro } from "@/lib/api";
import { exigirOrganizacao } from "@/lib/organizacao";
import { grupoPorId } from "@/lib/grupos";
import { garantirEncontros, listarEncontros } from "@/lib/encontros";

export const GET = rota(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  await exigirOrganizacao(id);
  const grupo = await grupoPorId(id);
  if (!grupo) return erro(404, "Grupo não encontrado.");
  await garantirEncontros(id);
  return NextResponse.json({ grupo, encontros: await listarEncontros(id) });
});
