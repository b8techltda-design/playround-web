import "server-only";
import { db } from "./supabase/admin";
import { regrasEfetivas } from "./regras";

export type Vagas = { limite: number | null; ocupadas: number; restantes: number | null };

// Vagas para avulsos no jogo, pela regra efetiva "vagas_avulsas" (grupo ou jogo).
// Sem a regra = sem limite. Só contam avulsos aprovados que responderam "vou".
export async function vagasDoEncontro(enc: { id: string; grupo_id: string }): Promise<Vagas> {
  const regras = await regrasEfetivas(enc);
  const v = regras.vagas_avulsas?.valor;
  const limite = typeof v === "number" && v >= 0 ? v : null;
  const [{ data: pres, error }, { data: ok, error: e2 }] = await Promise.all([
    db().from("presenca").select("pessoa_id").eq("encontro_id", enc.id).eq("tipo", "avulso").eq("resposta", "vou"),
    db().from("membro").select("pessoa_id").eq("grupo_id", enc.grupo_id).eq("ativo", true).eq("situacao", "aprovado"),
  ]);
  if (error) throw error;
  if (e2) throw e2;
  const aprovados = new Set((ok ?? []).map((m) => m.pessoa_id));
  const ocupadas = (pres ?? []).filter((p) => aprovados.has(p.pessoa_id)).length;
  return { limite, ocupadas, restantes: limite === null ? null : Math.max(0, limite - ocupadas) };
}

// Vagas para novos fixos: regra "limite_fixos" do grupo menos quem já divide a
// quadra (fixos e organização que joga). Sem a regra = sem limite.
export async function vagasFixasDoGrupo(grupoId: string, regrasGrupo?: Record<string, unknown> | null) {
  let regras = regrasGrupo;
  if (regras === undefined) {
    const { data, error } = await db().from("grupo").select("regras_personalizadas").eq("id", grupoId).single();
    if (error) throw error;
    regras = data.regras_personalizadas;
  }
  const v = regras?.limite_fixos;
  const limite = typeof v === "number" && v > 0 ? v : null;
  const { data: m, error: e2 } = await db().from("membro").select("papel, joga")
    .eq("grupo_id", grupoId).eq("ativo", true).eq("situacao", "aprovado");
  if (e2) throw e2;
  const ocupadas = (m ?? []).filter((x) => x.papel === "fixo" || (x.papel === "organizacao" && x.joga)).length;
  return { limite, ocupadas, restantes: limite === null ? null : Math.max(0, limite - ocupadas) };
}
