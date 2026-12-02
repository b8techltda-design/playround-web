import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { authClient } from "@/lib/supabase/auth";
import { db } from "@/lib/supabase/admin";
import { criarSessao } from "@/lib/sessao";
import { log } from "@/lib/log";

// Destino do link mágico. Aceita token_hash (funciona em qualquer navegador)
// e code (PKCE, mesmo navegador).
export async function GET(req: NextRequest) {
  const url = req.nextUrl;
  const sb = await authClient();
  const tokenHash = url.searchParams.get("token_hash");
  const tipo = (url.searchParams.get("type") ?? "email") as EmailOtpType;
  const code = url.searchParams.get("code");

  let email: string | undefined;
  if (tokenHash) {
    const { data, error } = await sb.auth.verifyOtp({ token_hash: tokenHash, type: tipo });
    if (error) log.erro("link mágico inválido", error.message);
    email = data.user?.email;
  } else if (code) {
    const { data, error } = await sb.auth.exchangeCodeForSession(code);
    if (error) log.erro("link mágico inválido", error.message);
    email = data.user?.email;
  }
  if (!email) return NextResponse.redirect(new URL("/entrar?erro=link", url));

  const { data: pessoa } = await db().from("pessoa").select("id").eq("email", email.toLowerCase()).maybeSingle();
  if (!pessoa) return NextResponse.redirect(new URL("/org/perfil", url));
  await criarSessao(pessoa.id);
  return NextResponse.redirect(new URL("/org", url));
}
