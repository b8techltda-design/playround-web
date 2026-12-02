import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { supabaseChaveServico, supabaseUrl } from "../env";

// Cliente com a service_role: só existe no servidor. Todas as leituras e
// escritas de dados do PlayRound passam por aqui (a RLS bloqueia a chave pública).
let cliente: SupabaseClient | null = null;

export function db(): SupabaseClient {
  if (cliente) return cliente;
  const url = supabaseUrl();
  const chave = supabaseChaveServico();
  if (!url || !chave) throw new Error("Supabase não configurado (variáveis de ambiente ausentes)");
  cliente = createClient(url, chave, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return cliente;
}
