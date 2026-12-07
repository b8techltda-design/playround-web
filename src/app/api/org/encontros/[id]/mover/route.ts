import { NextResponse } from "next/server";
import { corpoJson, erro, rota, texto } from "@/lib/api";
import { exigirOrganizacao } from "@/lib/organizacao";
import { encontroPorId } from "@/lib/encontros";
import { moverJogador } from "@/lib/jogo";
import { comJogo } from "@/lib/rotaJogo";

// Troca um jogador de time.
export const POST = rota(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const enc = await encontroPorId(id);
  if (!enc) return erro(404, "Encontro não encontrado.");
  await exigirOrganizacao(enc.grupo_id);
  const c = await corpoJson(req);
  return comJogo(async () => {
    await moverJogador(enc, texto(c.pessoaId, 40), texto(c.timeId, 40));
    return NextResponse.json({ ok: true });
  });
});
