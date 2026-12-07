import { NextResponse } from "next/server";
import { erro, rota } from "@/lib/api";
import { localizar } from "@/lib/localizacao";

// Localização do aparelho -> bairro, cidade e UF (e CEP quando possível). Nada é guardado.
export const GET = rota(async (req: Request) => {
  const u = new URL(req.url).searchParams;
  const lugar = await localizar(Number(u.get("lat")), Number(u.get("lon")));
  if (!lugar) return erro(404, "Não foi possível descobrir sua região. Digite o CEP.");
  return NextResponse.json(lugar);
});
