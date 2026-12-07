"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ListaVagas, type GrupoVaga, type Vaga } from "./ListaVagas";

const CHAVE = "playround_cep";

// "Perto de você": vagas por esporte conforme o CEP. O CEP fica só neste aparelho.
export function PertoDeVoce() {
  const [cep, setCep] = useState<string | null>(null);
  const [campo, setCampo] = useState("");
  const [dados, setDados] = useState<{ local: string; vagas: Vaga[]; grupos: GrupoVaga[] } | null>(null);
  const [estado, setEstado] = useState<"inicio" | "carregando" | "pronto" | "erro">("inicio");

  useEffect(() => {
    try { const salvo = localStorage.getItem(CHAVE); if (salvo) setCep(salvo); } catch {}
  }, []);

  useEffect(() => {
    if (!cep) return;
    setEstado("carregando");
    fetch(`/api/buscar?cep=${cep}`)
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.erro);
        setDados({ local: `${j.bairro ? `${j.bairro}, ` : ""}${j.cidade}`, vagas: j.vagas, grupos: j.grupos });
        setEstado("pronto");
      })
      .catch(() => setEstado("erro"));
  }, [cep]);

  function salvar(e: React.FormEvent) {
    e.preventDefault();
    const d = campo.replace(/\D/g, "");
    if (d.length !== 8) return;
    try { localStorage.setItem(CHAVE, d); } catch {}
    setCep(d);
  }
  function trocar() {
    try { localStorage.removeItem(CHAVE); } catch {}
    setCep(null); setDados(null); setEstado("inicio"); setCampo("");
  }

  return (
    <section className="mt-10">
      <div className="mb-1 flex items-baseline justify-between">
        <h2 className="text-lg font-bold">Perto de você</h2>
        {cep && <button type="button" onClick={trocar} className="py-1 text-sm font-medium text-texto-2">Trocar CEP</button>}
      </div>
      {!cep && (
        <form onSubmit={salvar} className="mt-2 rounded-bloco bg-superficie p-4">
          <p className="mb-3 text-sm text-texto-2">Informe seu CEP para ver jogos e grupos com vaga, por esporte. O CEP fica só neste aparelho.</p>
          <div className="flex gap-3">
            <input
              value={campo}
              onChange={(e) => { const d = e.target.value.replace(/\D/g, "").slice(0, 8); setCampo(d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d); }}
              inputMode="numeric" autoComplete="postal-code" placeholder="00000-000" aria-label="Seu CEP"
              className="min-h-12 min-w-0 flex-1 rounded-campo bg-fundo px-3.5 text-base text-texto outline-none placeholder:text-texto-2 focus:ring-2 focus:ring-linha"
            />
            <button type="submit" className="min-h-12 rounded-campo bg-texto px-4 font-semibold text-fundo">Ver vagas</button>
          </div>
        </form>
      )}
      {cep && estado === "carregando" && <p className="text-sm text-texto-2">Procurando vagas...</p>}
      {cep && estado === "erro" && <p className="text-sm text-erro">Não foi possível buscar agora. Confira o CEP ou tente mais tarde.</p>}
      {cep && estado === "pronto" && dados && (
        <>
          <p className="mb-4 text-sm text-texto-2">{dados.local}</p>
          {dados.vagas.length === 0 && dados.grupos.length === 0 ? (
            <p className="rounded-bloco bg-superficie p-4 text-sm text-texto-2">Nenhuma vaga aberta na sua cidade agora.</p>
          ) : (
            <>
              <ListaVagas vagas={dados.vagas} grupos={dados.grupos} limite={3} />
              <Link href={`/buscar?cep=${cep}`} className="mt-4 flex min-h-12 items-center justify-center rounded-campo bg-superficie text-base font-semibold">Ver todas as vagas</Link>
            </>
          )}
        </>
      )}
    </section>
  );
}
