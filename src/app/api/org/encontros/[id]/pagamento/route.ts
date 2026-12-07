import { NextResponse } from "next/server";
import { corpoJson, erro, rota, texto } from "@/lib/api";
import { exigirOrganizacao } from "@/lib/organizacao";
import { encontroPorId } from "@/lib/encontros";
import { db } from "@/lib/supabase/admin";

// Marca o pagamento do avulso (normalmente depois do jogo). Pago entra no crédito do mês.
export const POST = rota(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const enc = await encontroPorId(id);
  if (!enc) return erro(404, "Encontro não encontrado.");
  await exigirOrganizacao(enc.grupo_id);
  const c = await corpoJson(req);
  const pessoaId = texto(c.pessoaId, 40);
  if (typeof c.pago !== "boolean") return erro(400, "Informe se pagou.");
  const { data: p, error } = await db().from("presenca").select("tipo, pagamento").eq("encontro_id", id).eq("pessoa_id", pessoaId).maybeSingle();
  if (error) throw error;
  if (!p || p.tipo !== "avulso" || p.pagamento === "isento") return erro(409, "Não há pagamento para esta pessoa neste jogo.");
  const { error: e2 } = await db().from("presenca")
    .update(c.pago ? { pagamento: "pago", pago_em: new Date().toISOString() } : { pagamento: "pendente", pago_em: null })
    .eq("encontro_id", id).eq("pessoa_id", pessoaId);
  if (e2) throw e2;
  return NextResponse.json({ ok: true });
});
