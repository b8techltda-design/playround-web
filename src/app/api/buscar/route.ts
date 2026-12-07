import { NextResponse } from "next/server";
import { erro, rota } from "@/lib/api";
import { limparCep } from "@/lib/cep";
import { buscarVagas } from "@/lib/busca";
import { pessoaDaSessao } from "@/lib/sessao";
import { db } from "@/lib/supabase/admin";

// Busca pública de vagas por CEP (o CEP não é guardado).
export const GET = rota(async (req: Request) => {
  const cep = limparCep(new URL(req.url).searchParams.get("cep"));
  if (!cep) return erro(400, "Informe um CEP com 8 números.");
  const r = await buscarVagas(cep);
  if (!r.endereco) return erro(404, "CEP não encontrado.");
  // Quem está identificado não vê grupos dos quais já participa (ou aguarda aprovação).
  const pessoaId = await pessoaDaSessao();
  let meus = new Set<string>();
  if (pessoaId) {
    const { data } = await db().from("membro").select("grupo_id, ativo, situacao").eq("pessoa_id", pessoaId);
    meus = new Set((data ?? []).filter((m) => (m.ativo && m.situacao === "aprovado") || m.situacao === "pendente").map((m) => m.grupo_id));
  }
  return NextResponse.json({
    cidade: `${r.endereco.cidade}/${r.endereco.uf}`,
    bairro: r.endereco.bairro,
    vagas: r.vagas.filter((v) => !meus.has(v.grupoId)),
    grupos: r.grupos.filter((g) => !meus.has(g.grupoId)),
  });
});
