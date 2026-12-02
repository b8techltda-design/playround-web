import "server-only";
import { db } from "./supabase/admin";
import { TEXTO_CONSENTIMENTO } from "./consentimento";

export type Pessoa = { id: string; nome: string; celular: string | null; email: string | null };

export async function buscarPessoa(id: string): Promise<Pessoa | null> {
  const { data, error } = await db().from("pessoa").select("id,nome,celular,email").eq("id", id).maybeSingle();
  if (error) throw error;
  return data;
}

// Encontra pela celular ou cria a pessoa. Nome é atualizado se vier diferente.
export async function obterOuCriarPessoa(nome: string, celular: string): Promise<Pessoa> {
  const { data: existente } = await db().from("pessoa").select("id,nome,celular,email").eq("celular", celular).maybeSingle();
  if (existente) {
    if (existente.nome !== nome) {
      await db().from("pessoa").update({ nome }).eq("id", existente.id);
      existente.nome = nome;
    }
    return existente;
  }
  const { data, error } = await db().from("pessoa").insert({ nome, celular }).select("id,nome,celular,email").single();
  if (error) throw error;
  return data;
}

export async function registrarConsentimento(pessoaId: string, ip: string | null) {
  const { error } = await db().from("consentimento").insert({
    pessoa_id: pessoaId,
    texto_aceito: TEXTO_CONSENTIMENTO,
    ip,
  });
  if (error) throw error;
}
