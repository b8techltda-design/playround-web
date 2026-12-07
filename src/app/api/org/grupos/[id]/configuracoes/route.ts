import { NextResponse } from "next/server";
import { corpoJson, erro, rota } from "@/lib/api";
import { exigirOrganizacao } from "@/lib/organizacao";
import { lerReais } from "@/lib/dinheiro";
import { db } from "@/lib/supabase/admin";

// Valores definidos pela organização: valor do avulso (personalização do grupo)
// e valor mensal de cada quadra.
export const PATCH = rota(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  await exigirOrganizacao(id);
  const c = await corpoJson(req);

  if (c.acesso !== undefined) {
    if (c.acesso !== "aberto" && c.acesso !== "fechado") return erro(400, "Regra de entrada inválida.");
    const { error } = await db().from("grupo").update({ acesso: c.acesso }).eq("id", id);
    if (error) throw error;
  }

  if (c.valorAvulso !== undefined) {
    const v = lerReais(c.valorAvulso);
    if (v === null) return erro(400, "Valor do avulso inválido.");
    const { data: g, error } = await db().from("grupo").select("regras_personalizadas").eq("id", id).single();
    if (error) throw error;
    const regras = { ...(g.regras_personalizadas ?? {}), valor_avulso_centavos: v };
    const { error: e2 } = await db().from("grupo").update({ regras_personalizadas: regras }).eq("id", id);
    if (e2) throw e2;
  }

  if (Array.isArray(c.quadras)) {
    for (const q of c.quadras as { id?: unknown; valorMensal?: unknown }[]) {
      if (typeof q?.id !== "string") continue;
      const vazio = q.valorMensal === "" || q.valorMensal === null;
      const v = vazio ? null : lerReais(q.valorMensal);
      if (!vazio && v === null) return erro(400, "Valor mensal da quadra inválido.");
      const { error } = await db().from("local").update({ valor_mensal_centavos: v }).eq("id", q.id).eq("grupo_id", id);
      if (error) throw error;
    }
  }
  return NextResponse.json({ ok: true });
});
