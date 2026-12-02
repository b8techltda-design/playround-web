import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { supabaseChavePublica, supabaseUrl } from "../env";

// Cliente da Supabase Auth (chave pública) usado só para o link mágico da
// organização. Não lê tabelas: a RLS bloqueia tudo para a chave pública.
export async function authClient() {
  const store = await cookies();
  return createServerClient(
    supabaseUrl(),
    supabaseChavePublica(),
    {
      cookies: {
        getAll: () => store.getAll(),
        setAll: (lista) => {
          try {
            lista.forEach(({ name, value, options }) => store.set(name, value, options));
          } catch {
            // Chamado em Server Component: o proxy renova a sessão.
          }
        },
      },
    },
  );
}
