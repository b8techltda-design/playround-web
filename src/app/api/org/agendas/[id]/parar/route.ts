import { NextResponse } from "next/server";
import { erro, rota } from "@/lib/api";
import { exigirOrganizacao } from "@/lib/organizacao";
import { pararAgenda } from "@/lib/encontros";
import { db } from "@/lib/supabase/admin";

// Parar de agendar automaticamente os próximos jogos desta agenda.
export const POST = rota(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const { data: a, error } = await db().from("agenda").select("grupo_id").eq("id", id).maybeSingle();
  if (error) throw error;
  if (!a) return erro(404, "Agenda não encontrada.");
  await exigirOrganizacao(a.grupo_id);
  return NextResponse.json(await pararAgenda(id));
});
