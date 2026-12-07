import { NextResponse } from "next/server";
import { rota } from "@/lib/api";
import { exigirOrganizacao } from "@/lib/organizacao";
import { desfazerPonto, grupoDaPartida } from "@/lib/jogo";
import { comJogo } from "@/lib/rotaJogo";

// Desfaz o último ponto (reabre a partida se ela tinha acabado nesse ponto).
export const POST = rota(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  return comJogo(async () => {
    await exigirOrganizacao(await grupoDaPartida(id));
    return NextResponse.json(await desfazerPonto(id));
  });
});
