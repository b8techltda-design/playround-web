// Formatação e leitura de valores em reais (sempre em centavos no banco).
export function reais(centavos: number | null | undefined): string {
  const v = (centavos ?? 0) / 100;
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

// "15", "15,5", "R$ 15,50", "1.200,00" -> centavos. Null se inválido.
export function lerReais(texto: unknown): number | null {
  if (typeof texto === "number") return Number.isFinite(texto) && texto >= 0 ? Math.round(texto * 100) : null;
  if (typeof texto !== "string") return null;
  const limpo = texto.replace(/[R$\s]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".");
  if (limpo === "") return null;
  const n = Number(limpo);
  return Number.isFinite(n) && n >= 0 && n <= 1_000_000 ? Math.round(n * 100) : null;
}
