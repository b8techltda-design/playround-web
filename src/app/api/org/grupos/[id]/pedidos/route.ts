import { NextResponse } from "next/server";
import { corpoJson, erro, rota, texto } from "@/lib/api";
import { exigirOrganizacao } from "@/lib/organizacao";
import { registrarPresenca } from "@/lib/resposta";
import { hojeBrasilia } from "@/lib/datas";
import { db } from "@/lib/supabase/admin";
import { log } from "@/lib/log";

// A organização aprova ou recusa um pedido de entrada no grupo fechado.
// Aprovado: passa a ser membro e os "vou" que ele já deu nos próximos jogos passam a valer.
// Recusado: sai dos próximos jogos.
export const POST = rota(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const org = await exigirOrganizacao(id);
  const c = await corpoJson(req);
  const pessoaId = texto(c.pessoaId, 40);
  const decisao = c.decisao;
  if (decisao !== "aprovar" && decisao !== "recusar") return erro(400, "Decisão inválida.");
  const { data: m, error } = await db().from("membro").select("situacao").eq("grupo_id", id).eq("pessoa_id", pessoaId).maybeSingle();
  if (error) throw error;
  if (!m || m.situacao !== "pendente") return erro(404, "Pedido não encontrado.");

  const agora = new Date().toISOString();
  const aprovar = decisao === "aprovar";
  const { error: e2 } = await db().from("membro").update({
    situacao: aprovar ? "aprovado" : "recusado", ativo: aprovar, decidido_em: agora, decidido_por_pessoa_id: org.pessoa.id,
  }).eq("grupo_id", id).eq("pessoa_id", pessoaId);
  if (e2) throw e2;

  const { data: futuros, error: e3 } = await db()
    .from("presenca").select("resposta, encontro:encontro_id!inner(id, grupo_id, data, hora_inicio, status)")
    .eq("pessoa_id", pessoaId).eq("encontro.grupo_id", id).gte("encontro.data", hojeBrasilia().data);
  if (e3) throw e3;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  for (const p of (futuros ?? []) as any[]) {
    if (aprovar) {
      if (p.encontro.status !== "cancelado" && p.encontro.status !== "encerrado") {
        await registrarPresenca(p.encontro, pessoaId, { resposta: p.resposta });
      }
    } else {
      await db().from("presenca").delete().eq("encontro_id", p.encontro.id).eq("pessoa_id", pessoaId);
    }
  }
  log.info("pedido de entrada", { grupo: id, decisao });
  return NextResponse.json({ ok: true });
});
