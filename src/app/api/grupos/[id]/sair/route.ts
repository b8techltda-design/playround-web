import { NextResponse } from "next/server";
import { erro, rota } from "@/lib/api";
import { pessoaDaSessao } from "@/lib/sessao";
import { db } from "@/lib/supabase/admin";
import { log } from "@/lib/log";

// Sair do grupo (jogador ou organização). A última pessoa da organização não
// pode sair: precisa excluir o grupo, para ele não ficar sem gestão.
export const POST = rota(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const pessoaId = await pessoaDaSessao();
  if (!pessoaId) return erro(401, "Acesse pelo link do seu grupo.");
  const { data: m, error } = await db().from("membro").select("papel, ativo").eq("grupo_id", id).eq("pessoa_id", pessoaId).maybeSingle();
  if (error) throw error;
  if (!m || !m.ativo) return erro(404, "Você não faz parte deste grupo.");
  if (m.papel === "organizacao") {
    const { count, error: e2 } = await db().from("membro").select("pessoa_id", { count: "exact", head: true })
      .eq("grupo_id", id).eq("papel", "organizacao").eq("ativo", true);
    if (e2) throw e2;
    if ((count ?? 0) <= 1) return erro(409, "Você é a única pessoa da organização. Para sair, exclua o grupo.");
  }
  const { error: e3 } = await db().from("membro").update({ ativo: false }).eq("grupo_id", id).eq("pessoa_id", pessoaId);
  if (e3) throw e3;
  log.info("saiu do grupo", { grupo: id });
  return NextResponse.json({ ok: true });
});
