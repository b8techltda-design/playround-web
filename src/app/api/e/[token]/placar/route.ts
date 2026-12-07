import { NextResponse } from "next/server";
import { erro, rota } from "@/lib/api";
import { encontroPorToken } from "@/lib/encontros";
import { pessoaDaSessao } from "@/lib/sessao";
import { estadoDoJogo } from "@/lib/jogo";
import { db } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

// Times e placar ao vivo para quem é do grupo.
export const GET = rota(async (_req: Request, ctx: { params: Promise<{ token: string }> }) => {
  const { token } = await ctx.params;
  const e = await encontroPorToken(token);
  if (!e) return erro(404, "Jogo não encontrado.");
  const pessoaId = await pessoaDaSessao();
  if (!pessoaId) return erro(401, "Identifique-se pelo link do jogo.");
  const { data: m } = await db().from("membro").select("ativo, situacao").eq("grupo_id", e.grupo.id).eq("pessoa_id", pessoaId).maybeSingle();
  if (!m?.ativo || m.situacao !== "aprovado") return erro(403, "Só quem é do grupo vê os times.");
  const estado = await estadoDoJogo({ id: e.id, grupo_id: e.grupo.id, status: e.status });
  return NextResponse.json({ ...estado, eu: pessoaId });
});
