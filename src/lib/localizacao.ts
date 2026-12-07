import "server-only";
import { consultarCep, type Endereco } from "./cep";

export type Lugar = { cep: string | null; bairro: string; cidade: string; uf: string; ibge: string | null };

const cache = new Map<string, { quando: number; valor: Lugar | null }>();
const UMA_HORA = 60 * 60 * 1000;

/**
 * Converte a localização do aparelho em bairro, cidade e UF (OpenStreetMap / Nominatim).
 * As coordenadas são arredondadas (~100 m) antes de sair do servidor e não são guardadas.
 * Se o CEP do OpenStreetMap existir no ViaCEP, ele é usado; senão vale bairro + cidade.
 */
export async function localizar(lat: number, lon: number): Promise<Lugar | null> {
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  const la = lat.toFixed(3), lo = lon.toFixed(3);
  const chave = `${la},${lo}`;
  const c = cache.get(chave);
  if (c && Date.now() - c.quando < UMA_HORA) return c.valor;
  let valor: Lugar | null = null;
  try {
    const r = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&zoom=18&accept-language=pt-BR&lat=${la}&lon=${lo}`,
      { headers: { "User-Agent": "PlayRound/1.0 (+https://playround-web.vercel.app)" }, signal: AbortSignal.timeout(6000), cache: "no-store" },
    );
    if (r.ok) {
      const a = (await r.json())?.address ?? {};
      if (a.country_code === "br") {
        const uf = String(a["ISO3166-2-lvl4"] ?? "").replace(/^BR-/, "");
        const cidade = a.city ?? a.town ?? a.village ?? a.municipality ?? "";
        const bairro = a.suburb ?? a.neighbourhood ?? a.quarter ?? a.city_district ?? "";
        let end: Endereco | null = null;
        if (a.postcode) end = await consultarCep(a.postcode);
        if (end && end.cidade && end.uf === uf) {
          valor = { cep: end.cep, bairro: end.bairro || bairro, cidade: end.cidade, uf: end.uf, ibge: end.ibge || null };
        } else if (cidade && /^[A-Z]{2}$/.test(uf)) {
          valor = { cep: null, bairro, cidade, uf, ibge: null };
        }
      }
    }
  } catch {
    valor = null;
  }
  cache.set(chave, { quando: Date.now(), valor });
  return valor;
}
