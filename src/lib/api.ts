import "server-only";
import { NextResponse } from "next/server";
import { AcessoNegado } from "./organizacao";
import { log } from "./log";

export function erro(status: number, mensagem: string) {
  return NextResponse.json({ erro: mensagem }, { status });
}

// Envolve um handler de API com tratamento padrão de erros (sem dados pessoais no log).
export function rota<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A) => {
    try {
      return await fn(...args);
    } catch (e) {
      if (e instanceof AcessoNegado) return erro(e.status, e.message);
      log.erro("falha na API", e);
      return erro(500, "Algo deu errado. Tente de novo.");
    }
  };
}

export async function corpoJson(req: Request): Promise<Record<string, unknown>> {
  try {
    const j = await req.json();
    return j && typeof j === "object" ? j : {};
  } catch {
    return {};
  }
}

export const texto = (v: unknown, max = 120) => (typeof v === "string" ? v.trim().slice(0, max) : "");
