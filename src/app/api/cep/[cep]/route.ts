import { NextResponse } from "next/server";
import { consultarCep } from "@/lib/cep";

// Consulta pública de CEP (bairro e cidade), para preencher formulários.
export async function GET(_req: Request, ctx: { params: Promise<{ cep: string }> }) {
  const end = await consultarCep((await ctx.params).cep);
  if (!end) return NextResponse.json({ erro: "CEP não encontrado." }, { status: 404 });
  return NextResponse.json({ cep: end.cep, bairro: end.bairro, cidade: end.cidade, uf: end.uf, logradouro: end.logradouro });
}
