"use client";
import { obterLocalizacao } from "@/lib/dispositivo";

// Região usada na busca. Fica só neste aparelho (localStorage).
export type Regiao = { cep: string | null; cidade: string; uf: string; bairro: string; origem: "localizacao" | "cep" };
const CHAVE = "playround_regiao";
const NEGOU = "playround_sem_localizacao";

export function regiaoSalva(): Regiao | null {
  try {
    const t = localStorage.getItem(CHAVE);
    if (t) return JSON.parse(t);
    const antigo = localStorage.getItem("playround_cep"); // versão anterior guardava só o CEP
    if (antigo) return { cep: antigo, cidade: "", uf: "", bairro: "", origem: "cep" };
  } catch {}
  return null;
}
export function salvarRegiao(r: Regiao) {
  try { localStorage.setItem(CHAVE, JSON.stringify(r)); localStorage.removeItem("playround_cep"); } catch {}
}
export function esquecerRegiao() {
  try { localStorage.removeItem(CHAVE); localStorage.removeItem("playround_cep"); } catch {}
}
export function localizacaoNegada() {
  try { return localStorage.getItem(NEGOU) === "1"; } catch { return false; }
}

export function consultaDaRegiao(r: Regiao) {
  return r.cep ? `cep=${r.cep}` : `cidade=${encodeURIComponent(r.cidade)}&uf=${r.uf}&bairro=${encodeURIComponent(r.bairro)}`;
}

// Pede a localização ao aparelho e converte em região (sem guardar coordenadas).
export async function regiaoPelaLocalizacao(): Promise<Regiao | null> {
  const pos = await obterLocalizacao();
  if (!pos) {
    try { localStorage.setItem(NEGOU, "1"); } catch {}
    return null;
  }
  try { localStorage.removeItem(NEGOU); } catch {}
  const r = await fetch(`/api/localizacao?lat=${pos.lat}&lon=${pos.lon}`).catch(() => null);
  if (!r?.ok) return null;
  const j = await r.json();
  return { cep: j.cep, cidade: j.cidade, uf: j.uf, bairro: j.bairro ?? "", origem: "localizacao" };
}

export async function regiaoPeloCep(cepTexto: string): Promise<Regiao | null> {
  const d = cepTexto.replace(/\D/g, "");
  if (d.length !== 8) return null;
  const r = await fetch(`/api/cep/${d}`).catch(() => null);
  if (!r?.ok) return null;
  const j = await r.json();
  return { cep: d, cidade: j.cidade, uf: j.uf, bairro: j.bairro ?? "", origem: "cep" };
}

export function rotuloRegiao(r: Regiao) {
  const lugar = `${r.bairro ? `${r.bairro}, ` : ""}${r.cidade}${r.uf ? `/${r.uf}` : ""}`;
  return r.origem === "localizacao" ? `${lugar} · pela sua localização` : `${lugar}${r.cep ? ` · CEP ${r.cep.slice(0, 5)}-${r.cep.slice(5)}` : ""}`;
}
