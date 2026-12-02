import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { supabaseChavePublica, supabaseUrl } from "@/lib/env";

// Renova a sessão da Supabase Auth (organização) nas rotas de gestão.
export async function proxy(req: NextRequest) {
  let res = NextResponse.next({ request: req });
  // Sem Supabase configurada (ex.: antes da integração), não derruba as páginas.
  if (!supabaseUrl() || !supabaseChavePublica()) return res;
  const sb = createServerClient(
    supabaseUrl(),
    supabaseChavePublica(),
    {
      cookies: {
        getAll: () => req.cookies.getAll(),
        setAll: (lista) => {
          lista.forEach(({ name, value }) => req.cookies.set(name, value));
          res = NextResponse.next({ request: req });
          lista.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
        },
      },
    },
  );
  try {
    await sb.auth.getUser();
  } catch {
    // Falha de rede na Auth: segue sem renovar a sessão.
  }
  return res;
}

export const config = {
  matcher: ["/org/:path*", "/api/org/:path*", "/"],
};
