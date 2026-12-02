import { NextResponse } from "next/server";
import { erro, rota } from "@/lib/api";
import { pessoaDaSessao } from "@/lib/sessao";
import { proximosJogos } from "@/lib/jogos";

export const GET = rota(async () => {
  const pessoaId = await pessoaDaSessao();
  if (!pessoaId) return erro(401, "Acesse pelo link do seu grupo.");
  return NextResponse.json({ jogos: await proximosJogos(pessoaId) });
});
