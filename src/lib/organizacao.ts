import "server-only";
import { authClient } from "./supabase/auth";
import { db } from "./supabase/admin";
import { supabaseChavePublica, supabaseUrl } from "./env";
import type { Pessoa } from "./pessoas";

export type Organizador = { email: string; pessoa: Pessoa | null };

// Quem entrou pelo link mágico (Supabase Auth). Null se não houver sessão.
export async function organizadorAtual(): Promise<Organizador | null> {
  if (!supabaseUrl() || !supabaseChavePublica()) return null;
  const sb = await authClient();
  const { data } = await sb.auth.getUser();
  const email = data.user?.email?.toLowerCase();
  if (!email) return null;
  const { data: pessoa } = await db().from("pessoa").select("id,nome,celular,email").eq("email", email).maybeSingle();
  return { email, pessoa };
}

// Só membros com papel "organizacao" no grupo acessam a gestão dele.
export async function organizaGrupo(pessoaId: string, grupoId: string): Promise<boolean> {
  const { data } = await db()
    .from("membro")
    .select("papel")
    .eq("grupo_id", grupoId)
    .eq("pessoa_id", pessoaId)
    .eq("papel", "organizacao")
    .eq("ativo", true)
    .maybeSingle();
  return !!data;
}

export class AcessoNegado extends Error {
  constructor(public status: 401 | 403) {
    super(status === 401 ? "Entre como organizador" : "Acesso restrito à organização do grupo");
  }
}

// Exige organizador logado e com papel organizacao no grupo.
export async function exigirOrganizacao(grupoId: string) {
  const org = await organizadorAtual();
  if (!org?.pessoa) throw new AcessoNegado(401);
  if (!(await organizaGrupo(org.pessoa.id, grupoId))) throw new AcessoNegado(403);
  return org as Organizador & { pessoa: Pessoa };
}
