import { NextResponse } from "next/server";
import { erro, rota } from "@/lib/api";
import { exigirOrganizacao } from "@/lib/organizacao";
import { encontroPorId } from "@/lib/encontros";
import { db } from "@/lib/supabase/admin";

export const POST = rota(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const enc = await encontroPorId(id);
  if (!enc) return erro(404, "Encontro não encontrado.");
  await exigirOrganizacao(enc.grupo_id);
  if (enc.status !== "cancelado") return erro(409, "Este encontro não está cancelado.");
  const { error } = await db().from("encontro").update({ status: "agendado", motivo_cancelamento: null }).eq("id", id);
  if (error) throw error;
  return NextResponse.json({ ok: true });
});
