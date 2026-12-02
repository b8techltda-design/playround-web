"use client";
// Todas as telas enviam dados só para as rotas de API do servidor.
export async function enviar(url: string, metodo: "POST" | "PATCH", corpo?: unknown): Promise<{ ok: boolean; erro?: string; dados?: Record<string, unknown> }> {
  try {
    const r = await fetch(url, {
      method: metodo,
      headers: { "content-type": "application/json" },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    });
    const dados = await r.json().catch(() => ({}));
    return r.ok ? { ok: true, dados } : { ok: false, erro: dados.erro ?? "Algo deu errado. Tente de novo." };
  } catch {
    return { ok: false, erro: "Sem conexão. Confira a internet e tente de novo." };
  }
}
