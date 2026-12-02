import "server-only";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";

// O aparelho do jogador fica lembrado por um cookie httpOnly assinado pela
// própria aplicação (sem senha e sem SMS).
export const COOKIE_SESSAO = "pr_sessao";
const DURACAO_DIAS = 365;

function segredo() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET ausente ou curto (mínimo 32 caracteres)");
  return new TextEncoder().encode(s);
}

export async function criarSessao(pessoaId: string) {
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(pessoaId)
    .setIssuedAt()
    .setExpirationTime(`${DURACAO_DIAS}d`)
    .sign(segredo());
  const store = await cookies();
  store.set(COOKIE_SESSAO, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: DURACAO_DIAS * 24 * 60 * 60,
  });
}

export async function pessoaDaSessao(): Promise<string | null> {
  const store = await cookies();
  const token = store.get(COOKIE_SESSAO)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, segredo(), { algorithms: ["HS256"] });
    return typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
}

export async function encerrarSessao() {
  const store = await cookies();
  store.delete(COOKIE_SESSAO);
}
