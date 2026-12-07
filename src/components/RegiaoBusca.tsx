"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { EscolherRegiao } from "./EscolherRegiao";
import { consultaDaRegiao, localizacaoNegada, regiaoPelaLocalizacao, regiaoSalva, salvarRegiao, type Regiao } from "./regiao";

// Topo da busca: sem região na URL, usa a salva ou a localização do aparelho; sempre dá para trocar.
export function RegiaoBusca({ rotulo }: { rotulo: string | null }) {
  const router = useRouter();
  const [trocando, setTrocando] = useState(!rotulo);
  const [localizando, setLocalizando] = useState(false);

  useEffect(() => {
    if (rotulo) return;
    const salva = regiaoSalva();
    if (salva) return router.replace(`/buscar?${consultaDaRegiao(salva)}`);
    if (localizacaoNegada()) return;
    setLocalizando(true);
    regiaoPelaLocalizacao().then((r) => {
      setLocalizando(false);
      if (r) { salvarRegiao(r); router.replace(`/buscar?${consultaDaRegiao(r)}`); }
    });
  }, [rotulo, router]);

  function escolher(r: Regiao) {
    salvarRegiao(r);
    setTrocando(false);
    router.push(`/buscar?${consultaDaRegiao(r)}`);
  }

  if (localizando) return <p className="text-sm text-texto-2">Usando sua localização...</p>;
  if (trocando) return <EscolherRegiao onEscolher={escolher} onCancelar={rotulo ? () => setTrocando(false) : undefined} />;
  return (
    <div className="flex items-center justify-between gap-3 rounded-bloco bg-superficie px-4 py-3">
      <p className="min-w-0 text-sm"><span className="text-texto-2">Região: </span><span className="font-semibold">{rotulo}</span></p>
      <button type="button" onClick={() => setTrocando(true)} className="shrink-0 py-1 text-sm font-medium text-texto-2">Trocar</button>
    </div>
  );
}
