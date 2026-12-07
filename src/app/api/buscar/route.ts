import { NextResponse } from "next/server";
import { erro, rota } from "@/lib/api";
import { limparCep } from "@/lib/cep";
import { buscarNaRegiao, buscarVagas } from "@/lib/busca";
import { pessoaDaSessao } from "@/lib/sessao";
import { db } from "@/lib/supabase/admin";

// Busca pública de vagas por CEP (o CEP não é guardado).
export const GET = rota(async (req: Request) => {
  const u = new URL(req.url).searchParams;
  const cep = limparCep(u.get("cep"));
  const cidadeParam = (u.get("cidade") ?? "").trim().slice(0, 80);
  const ufParam = (u.get("uf") ?? "").trim().toUpperCase();
  let r: { endereco: { cidade: string; uf: string; bairro: string } | null; vagas: Awaited<ReturnType<typeof buscarVagas>>["vagas"]; grupos: Awaited<ReturnType<typeof buscarVagas>>["grupos"] };
  if (cep) {
    r = await buscarVagas(cep);
    if (!r.endereco) return erro(404, "CEP não encontrado.");
  } else if (cidadeParam && /^[A-Z]{2}$/.test(ufParam)) {
    // Região vinda da localização do aparelho (sem CEP válido).
    const bairro = (u.get("bairro") ?? "").trim().slice(0, 80);
    r = { endereco: { cidade: cidadeParam, uf: ufParam, bairro }, ...(await buscarNaRegiao({ cidade: cidadeParam, uf: ufParam, bairro, ibge: null })) };
  } else return erro(400, "Informe um CEP com 8 números.");
  // Quem está identificado não vê grupos dos quais já participa (ou aguarda aprovação).
  const pessoaId = await pessoaDaSessao();
  let meus = new Set<string>();
  if (pessoaId) {
    const { data } = await db().from("membro").select("grupo_id, ativo, situacao").eq("pessoa_id", pessoaId);
    meus = new Set((data ?? []).filter((m) => (m.ativo && m.situacao === "aprovado") || m.situacao === "pendente").map((m) => m.grupo_id));
  }
  return NextResponse.json({
    cidade: `${r.endereco!.cidade}/${r.endereco!.uf}`,
    bairro: r.endereco!.bairro,
    vagas: r.vagas.filter((v) => !meus.has(v.grupoId)),
    grupos: r.grupos.filter((g) => !meus.has(g.grupoId)),
  });
});
