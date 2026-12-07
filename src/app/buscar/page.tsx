import type { Metadata } from "next";
import Link from "next/link";
import { limparCep, formatarCep } from "@/lib/cep";
import { buscarVagas } from "@/lib/busca";
import { pessoaDaSessao } from "@/lib/sessao";
import { db } from "@/lib/supabase/admin";
import { ListaVagas } from "@/components/ListaVagas";
import { Botao, Erro, Titulo, Topo } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Procurar jogo",
  description: "Encontre vagas em jogos perto de você e confirme sua presença.",
  openGraph: { title: "Procurar jogo · PlayRound", description: "Encontre vagas em jogos perto de você." },
};

// Busca pública de vagas por CEP.
export default async function Buscar({ searchParams }: { searchParams: Promise<{ cep?: string }> }) {
  const bruto = (await searchParams).cep ?? "";
  const cep = limparCep(bruto);
  const r0 = cep ? await buscarVagas(cep) : null;
  const pessoaId = await pessoaDaSessao();
  const meus = new Set<string>();
  if (pessoaId) {
    const { data } = await db().from("membro").select("grupo_id, ativo, situacao").eq("pessoa_id", pessoaId);
    for (const m of data ?? []) if ((m.ativo && m.situacao === "aprovado") || m.situacao === "pendente") meus.add(m.grupo_id);
  }
  const r = r0 && { ...r0, vagas: r0.vagas.filter((v) => !meus.has(v.grupoId)), grupos: r0.grupos.filter((g) => !meus.has(g.grupoId)) };

  return (
    <main>
      <Topo voltar="/" />
      <Titulo sub="Jogos e grupos abertos perto de você, com vaga.">Procurar jogo</Titulo>

      <form method="get" className="flex items-end gap-3">
        <label className="block flex-1">
          <span className="mb-1.5 block text-sm font-medium text-texto-2">Seu CEP</span>
          <input
            name="cep"
            inputMode="numeric"
            autoComplete="postal-code"
            placeholder="00000-000"
            defaultValue={cep ? formatarCep(cep) : bruto}
            maxLength={9}
            required
            className="min-h-12 w-full rounded-campo bg-superficie px-3.5 text-base text-texto outline-none placeholder:text-texto-2 focus:ring-2 focus:ring-linha"
          />
        </label>
        <div className="w-32"><Botao type="submit">Buscar</Botao></div>
      </form>
      <p className="mt-2 text-xs text-texto-2">Seu CEP é usado só nesta busca e não fica guardado.</p>

      {bruto && !cep && <div className="mt-4"><Erro>Informe um CEP com 8 números.</Erro></div>}
      {cep && r && !r.endereco && <div className="mt-4"><Erro>CEP não encontrado. Confira o número.</Erro></div>}

      {r?.endereco && (
        <section className="mt-8">
          <p className="mb-5 text-sm text-texto-2">
            {r.endereco.bairro ? `${r.endereco.bairro}, ` : ""}{r.endereco.cidade}/{r.endereco.uf} · jogos dos próximos 14 dias e grupos com vaga
          </p>
          {r.vagas.length === 0 && r.grupos.length === 0 ? (
            <p className="rounded-bloco bg-superficie p-4 text-sm text-texto-2">Ainda não há vagas abertas na sua cidade. Tente de novo em alguns dias.</p>
          ) : (
            <ListaVagas vagas={r.vagas} grupos={r.grupos} />
          )}
        </section>
      )}
    </main>
  );
}
