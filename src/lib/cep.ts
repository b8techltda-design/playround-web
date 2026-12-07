import "server-only";

export type Endereco = { cep: string; logradouro: string; bairro: string; cidade: string; uf: string; ibge: string };

const cache = new Map<string, { quando: number; valor: Endereco | null }>();
const UM_DIA = 24 * 60 * 60 * 1000;

export function limparCep(texto: unknown): string | null {
  if (typeof texto !== "string") return null;
  const d = texto.replace(/\D/g, "");
  return d.length === 8 ? d : null;
}

export function formatarCep(cep: string) {
  return `${cep.slice(0, 5)}-${cep.slice(5)}`;
}

// Consulta o CEP no ViaCEP (serviço público). Null se não existir ou se o serviço falhar.
export async function consultarCep(cepTexto: unknown): Promise<Endereco | null> {
  const cep = limparCep(cepTexto);
  if (!cep) return null;
  const c = cache.get(cep);
  if (c && Date.now() - c.quando < UM_DIA) return c.valor;
  try {
    const r = await fetch(`https://viacep.com.br/ws/${cep}/json/`, { signal: AbortSignal.timeout(5000), cache: "no-store" });
    if (!r.ok) return null;
    const j = await r.json();
    const valor: Endereco | null = j?.erro ? null : {
      cep, logradouro: j.logradouro ?? "", bairro: j.bairro ?? "", cidade: j.localidade ?? "", uf: j.uf ?? "", ibge: j.ibge ?? "",
    };
    cache.set(cep, { quando: Date.now(), valor });
    return valor;
  } catch {
    return null;
  }
}
