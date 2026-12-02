import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Cliente com a service_role: só existe no servidor. Todas as leituras e
// escritas de dados do PlayRound passam por aqui (a RLS bloqueia a chave pública).
let cliente: SupabaseClient | null = null;

export function db(): SupabaseClient {
  if (cliente) return cliente;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !chave) throw new Error("Supabase não configurado (variáveis de ambiente ausentes)");
  cliente = createClient(url, chave, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return cliente;
}
