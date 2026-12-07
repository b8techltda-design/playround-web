"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ListaVagas, type GrupoVaga, type Vaga } from "./ListaVagas";
import { EscolherRegiao } from "./EscolherRegiao";
import { consultaDaRegiao, esquecerRegiao, localizacaoNegada, regiaoPelaLocalizacao, regiaoSalva, rotuloRegiao, salvarRegiao, type Regiao } from "./regiao";

// "Perto de você": vagas por esporte na região da pessoa. Na primeira vez usa a
// localização do aparelho; se não der, pede o CEP. Sempre dá para trocar.
export function PertoDeVoce() {
  const [regiao, setRegiao] = useState<Regiao | null>(null);
  const [trocando, setTrocando] = useState(false);
  const [estado, setEstado] = useState<"inicio" | "localizando" | "carregando" | "pronto" | "erro">("inicio");
  const [dados, setDados] = useState<{ vagas: Vaga[]; grupos: GrupoVaga[]; cidade: string } | null>(null);

  useEffect(() => {
    const salva = regiaoSalva();
    if (salva) return setRegiao(salva);
    if (localizacaoNegada()) return;
    setEstado("localizando");
    regiaoPelaLocalizacao().then((r) => {
      if (r) { salvarRegiao(r); setRegiao(r); } else setEstado("inicio");
    });
  }, []);

  useEffect(() => {
    if (!regiao) return;
    setEstado("carregando");
    fetch(`/api/buscar?${consultaDaRegiao(regiao)}`)
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.erro);
        if (!regiao.cidade) { const completa = { ...regiao, cidade: j.cidade.split("/")[0], uf: j.cidade.split("/")[1] ?? "", bairro: j.bairro ?? "" }; salvarRegiao(completa); setRegiao(completa); }
        setDados({ vagas: j.vagas, grupos: j.grupos, cidade: j.cidade });
        setEstado("pronto");
      })
      .catch(() => setEstado("erro"));
  }, [regiao?.cep, regiao?.cidade, regiao?.bairro]); // eslint-disable-line react-hooks/exhaustive-deps

  function escolher(r: Regiao) {
    salvarRegiao(r);
    setRegiao(r);
    setTrocando(false);
  }

  return (
    <section className="mt-10">
      <div className="mb-1 flex items-baseline justify-between">
        <h2 className="text-lg font-bold">Perto de você</h2>
        {regiao && !trocando && <button type="button" onClick={() => setTrocando(true)} className="py-1 text-sm font-medium text-texto-2">Trocar</button>}
      </div>
      {regiao && !trocando && <p className="mb-4 text-sm text-texto-2">{rotuloRegiao(regiao)}</p>}

      {estado === "localizando" && <p className="text-sm text-texto-2">Usando sua localização...</p>}
      {(!regiao && estado === "inicio") || trocando ? (
        <div className="mt-2">
          <EscolherRegiao onEscolher={escolher} onCancelar={trocando ? () => setTrocando(false) : undefined} />
          {trocando && <button type="button" onClick={() => { esquecerRegiao(); setRegiao(null); setTrocando(false); setDados(null); setEstado("inicio"); }} className="mt-2 py-1 text-sm font-medium text-texto-2">Esquecer região</button>}
        </div>
      ) : null}

      {regiao && !trocando && estado === "carregando" && <p className="text-sm text-texto-2">Procurando vagas...</p>}
      {regiao && !trocando && estado === "erro" && <p className="text-sm text-erro">Não foi possível buscar agora. Toque em Trocar ou tente mais tarde.</p>}
      {regiao && !trocando && estado === "pronto" && dados && (
        dados.vagas.length === 0 && dados.grupos.length === 0 ? (
          <p className="rounded-bloco bg-superficie p-4 text-sm text-texto-2">Nenhuma vaga aberta em {dados.cidade} agora.</p>
        ) : (
          <>
            <ListaVagas vagas={dados.vagas} grupos={dados.grupos} limite={3} />
            <Link href={`/buscar?${consultaDaRegiao(regiao)}`} className="mt-4 flex min-h-12 items-center justify-center rounded-campo bg-superficie text-base font-semibold">Ver todas as vagas</Link>
          </>
        )
      )}
    </section>
  );
}
