import { NextResponse } from "next/server";
import { rota, erro, corpoJson, texto } from "@/lib/api";
import { db } from "@/lib/supabase/admin";
import { log } from "@/lib/log";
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

// Excluir o grupo (só organização). Exige digitar o nome do grupo.
// Apaga em cascata: membros, quadras, agendas, jogos, presenças e tudo da operação.
export const DELETE = rota(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  await exigirOrganizacao(id);
  const grupo = await grupoPorId(id);
  if (!grupo) return erro(404, "Grupo não encontrado.");
  const confirmacao = texto((await corpoJson(req)).confirmacao, 120);
  if (confirmacao.toLocaleLowerCase("pt-BR") !== grupo.nome.trim().toLocaleLowerCase("pt-BR")) {
    return erro(400, "Digite o nome do grupo exatamente como aparece para confirmar.");
  }
  const { error } = await db().from("grupo").delete().eq("id", id);
  if (error) throw error;
  log.info("grupo excluído", { grupo: id, homologacao: grupo.homologacao });
  return NextResponse.json({ ok: true });
});
