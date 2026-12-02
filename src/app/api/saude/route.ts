import { NextResponse } from "next/server";
import { supabaseChavePublica, supabaseChaveServico, supabaseUrl } from "@/lib/env";

export const dynamic = "force-dynamic";

// Saúde da configuração: só diz SE cada variável existe, nunca o valor.
export async function GET() {
  const nomes = [
    "NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    "SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_SECRET_KEY",
    "RESEND_API_KEY", "SESSION_SECRET",
  ];
  return NextResponse.json({
    variaveis: Object.fromEntries(nomes.map((n) => [n, !!process.env[n]])),
    session_secret_ok: (process.env.SESSION_SECRET ?? "").length >= 32,
    supabase_ok: !!(supabaseUrl() && supabaseChavePublica() && supabaseChaveServico()),
  });
}
