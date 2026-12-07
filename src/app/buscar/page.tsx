import type { Metadata } from "next";
import { limparCep } from "@/lib/cep";
import { buscarNaRegiao, buscarVagas } from "@/lib/busca";
import { pessoaDaSessao } from "@/lib/sessao";
import { db } from "@/lib/supabase/admin";
import { ListaVagas } from "@/components/ListaVagas";
import { RegiaoBusca } from "@/components/RegiaoBusca";
import { Erro, Titulo, Topo } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Procurar jogo",
  description: "Encontre vagas em jogos e grupos perto de você.",
  openGraph: { title: "Procurar jogo · PlayRound", description: "Encontre vagas em jogos e grupos perto de você." },
};

type Q = { cep?: string; cidade?: string; uf?: string; bairro?: string };

// Busca pública de vagas pela região (localização do aparelho ou CEP).
export default async function Buscar({ searchParams }: { searchParams: Promise<Q> }) {
  const q = await searchParams;
  const cep = limparCep(q.cep ?? "");
  const cidade = (q.cidade ?? "").trim().slice(0, 80);
  const uf = (q.uf ?? "").trim().toUpperCase();
  const bairro = (q.bairro ?? "").trim().slice(0, 80);

  let regiao: { cidade: string; uf: string; bairro: string } | null = null;
  let resultado: Awaited<ReturnType<typeof buscarNaRegiao>> | null = null;
  let erro: string | null = null;
  if (cep) {
    const r = await buscarVagas(cep);
    if (r.endereco) { regiao = r.endereco; resultado = r; } else erro = "CEP não encontrado. Confira o número.";
  } else if (cidade && /^[A-Z]{2}$/.test(uf)) {
    regiao = { cidade, uf, bairro };
    resultado = await buscarNaRegiao({ cidade, uf, bairro, ibge: null });
  } else if (q.cep) erro = "Informe um CEP com 8 números.";

  // Não mostra grupos dos quais a pessoa já participa ou aguarda aprovação.
  if (resultado) {
    const pessoaId = await pessoaDaSessao();
    if (pessoaId) {
      const { data } = await db().from("membro").select("grupo_id, ativo, situacao").eq("pessoa_id", pessoaId);
      const meus = new Set((data ?? []).filter((m) => (m.ativo && m.situacao === "aprovado") || m.situacao === "pendente").map((m) => m.grupo_id));
      resultado = { vagas: resultado.vagas.filter((v) => !meus.has(v.grupoId)), grupos: resultado.grupos.filter((g) => !meus.has(g.grupoId)) };
    }
  }
  const rotulo = regiao ? `${regiao.bairro ? `${regiao.bairro}, ` : ""}${regiao.cidade}/${regiao.uf}` : null;

  return (
    <main>
      <Topo voltar="/" />
      <Titulo sub="Jogos e grupos abertos perto de você, com vaga.">Procurar jogo</Titulo>
      <RegiaoBusca key={rotulo ?? "vazio"} rotulo={rotulo} />
      {erro && <div className="mt-4"><Erro>{erro}</Erro></div>}

      {resultado && (
        <section className="mt-8">
          <p className="mb-5 text-sm text-texto-2">Jogos dos próximos 14 dias e grupos com vaga para entrar.</p>
          {resultado.vagas.length === 0 && resultado.grupos.length === 0 ? (
            <p className="rounded-bloco bg-superficie p-4 text-sm text-texto-2">Ainda não há vagas abertas na sua cidade. Tente de novo em alguns dias.</p>
          ) : (
            <ListaVagas vagas={resultado.vagas} grupos={resultado.grupos} />
          )}
        </section>
      )}
    </main>
  );
}
