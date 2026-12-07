"use client";
import { useState } from "react";
import { regiaoPelaLocalizacao, regiaoPeloCep, type Regiao } from "./regiao";

// Campo de CEP + "Usar minha localização".
export function EscolherRegiao({ onEscolher, onCancelar, aviso }: { onEscolher: (r: Regiao) => void; onCancelar?: () => void; aviso?: string }) {
  const [campo, setCampo] = useState("");
  const [erro, setErro] = useState<string | undefined>(aviso);
  const [ocupado, setOcupado] = useState(false);

  async function porCep(e: React.FormEvent) {
    e.preventDefault();
    setErro(undefined);
    setOcupado(true);
    const r = await regiaoPeloCep(campo);
    setOcupado(false);
    if (!r) return setErro("CEP não encontrado. Confira o número.");
    onEscolher(r);
  }
  async function porLocalizacao() {
    setErro(undefined);
    setOcupado(true);
    const r = await regiaoPelaLocalizacao();
    setOcupado(false);
    if (!r) return setErro("Não conseguimos usar sua localização. Permita o acesso no navegador ou digite o CEP.");
    onEscolher(r);
  }

  return (
    <div className="rounded-bloco bg-superficie p-4">
      <button type="button" disabled={ocupado} onClick={porLocalizacao}
        className="min-h-12 w-full rounded-campo bg-texto px-4 text-base font-semibold text-fundo disabled:opacity-60">
        {ocupado ? "Procurando..." : "Usar minha localização"}
      </button>
      <p className="my-3 text-center text-xs text-texto-2">ou digite o CEP</p>
      <form onSubmit={porCep} className="flex gap-3">
        <input
          value={campo}
          onChange={(e) => { const d = e.target.value.replace(/\D/g, "").slice(0, 8); setCampo(d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d); }}
          inputMode="numeric" autoComplete="postal-code" placeholder="00000-000" aria-label="CEP"
          className="min-h-12 min-w-0 flex-1 rounded-campo bg-fundo px-3.5 text-base text-texto outline-none placeholder:text-texto-2 focus:ring-2 focus:ring-linha"
        />
        <button type="submit" disabled={ocupado} className="min-h-12 rounded-campo bg-fundo px-4 font-semibold text-texto disabled:opacity-60">Buscar</button>
      </form>
      {erro && <p className="mt-2 text-sm text-erro">{erro}</p>}
      <p className="mt-3 text-xs text-texto-2">A localização é usada só para achar seu bairro e cidade, e não fica guardada. A região fica salva só neste aparelho.</p>
      {onCancelar && <button type="button" onClick={onCancelar} className="mt-2 py-1 text-sm font-medium text-texto-2">Cancelar</button>}
    </div>
  );
}
