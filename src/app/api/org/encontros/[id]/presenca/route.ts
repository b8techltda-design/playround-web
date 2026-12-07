import { NextResponse } from "next/server";
import { corpoJson, erro, rota, texto } from "@/lib/api";
import { exigirOrganizacao } from "@/lib/organizacao";
import { encontroPorId } from "@/lib/encontros";
import { ErroPresenca, RESPOSTAS, registrarPresenca, type Resposta } from "@/lib/resposta";

// A organização marca a resposta (antes do jogo) e a chegada (na quadra).
// Sem prazo: a organização pode ajustar até o jogo ser encerrado.
export const POST = rota(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const enc = await encontroPorId(id);
  if (!enc) return erro(404, "Encontro não encontrado.");
  await exigirOrganizacao(enc.grupo_id);
  const c = await corpoJson(req);
  const pessoaId = texto(c.pessoaId, 40);
  const resposta = RESPOSTAS.includes(c.resposta as Resposta) ? (c.resposta as Resposta) : undefined;
  const chegou = typeof c.chegou === "boolean" ? c.chegou : undefined;
  if (!pessoaId || (resposta === undefined && chegou === undefined)) return erro(400, "Nada para alterar.");
  try {
    return NextResponse.json({ ok: true, ...(await registrarPresenca(enc, pessoaId, { resposta, chegou })) });
  } catch (e) {
    if (e instanceof ErroPresenca) return erro(e.status, e.message);
    throw e;
  }
});
