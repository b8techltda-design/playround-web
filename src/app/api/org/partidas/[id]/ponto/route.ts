import { NextResponse } from "next/server";
import { corpoJson, rota, texto } from "@/lib/api";
import { exigirOrganizacao } from "@/lib/organizacao";
import { grupoDaPartida, marcarPonto } from "@/lib/jogo";
import { comJogo } from "@/lib/rotaJogo";

// Marca um ponto para o time.
export const POST = rota(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  return comJogo(async () => {
    const org = await exigirOrganizacao(await grupoDaPartida(id));
    const c = await corpoJson(req);
    return NextResponse.json(await marcarPonto(id, texto(c.timeId, 40), org.pessoa.id));
  });
});
