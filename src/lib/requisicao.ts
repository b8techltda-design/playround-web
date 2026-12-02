import type { NextRequest } from "next/server";

export function ipDaRequisicao(req: NextRequest | Request): string | null {
  const h = req.headers;
  return h.get("x-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || null;
}
