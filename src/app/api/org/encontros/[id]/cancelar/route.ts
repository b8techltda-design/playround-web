import { NextResponse } from "next/server";
import { corpoJson, erro, rota, texto } from "@/lib/api";
import { exigirOrganizacao } from "@/lib/organizacao";
import { encontroPorId } from "@/lib/encontros";
import { db } from "@/lib/supabase/admin";

// Cancela uma data com motivo. O encontro continua aparecendo, marcado como cancelado.
export const POST = rota(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const enc = await encontroPorId(id);
  if (!enc) return erro(404, "Encontro não encontrado.");
  await exigirOrganizacao(enc.grupo_id);
  const motivo = texto((await corpoJson(req)).motivo, 200);
  if (!motivo) return erro(400, "Informe o motivo do cancelamento.");
  if (enc.status === "encerrado") return erro(409, "Este encontro já foi encerrado.");
  const { error } = await db().from("encontro").update({ status: "cancelado", motivo_cancelamento: motivo }).eq("id", id);
  if (error) throw error;
  return NextResponse.json({ ok: true });
});
