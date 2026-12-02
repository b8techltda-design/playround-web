import { iconeP } from "@/lib/imagens";

// Ícones do manifesto (192 e 512).
export async function GET(_req: Request, ctx: { params: Promise<{ tamanho: string }> }) {
  const t = Number((await ctx.params).tamanho);
  if (t !== 192 && t !== 512) return new Response("Não encontrado", { status: 404 });
  const r = iconeP(t);
  r.headers.set("cache-control", "public, max-age=86400, immutable");
  return r;
}
