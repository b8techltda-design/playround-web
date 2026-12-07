import "server-only";
import { db } from "./supabase/admin";
import { regrasEfetivas } from "./regras";

export type Vagas = {
  /** Jogadores por jogo definidos pela organização (grupo ou jogo). Null = sem limite. */
  capacidade: number | null;
  /** Sugestão do esporte: jogadores por time × times em quadra. */
  sugestao: number | null;
  confirmados: number;
  /** Fixos e organização que joga e ainda não disseram "não vou": a vaga fica guardada. */
  reservadosFixos: number;
  avulsosConfirmados: number;
  /** Vagas que sobram para avulsos. Null = sem limite. */
  restantes: number | null;
  /** Compatibilidade com telas antigas. */
  limite: number | null;
  ocupadas: number;
};

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null);

export function sugestaoJogadores(regras: Record<string, { valor: unknown } | undefined>) {
  const porTime = num(regras.jogadores_por_time?.valor);
  const times = num(regras.times_em_quadra?.valor);
  return porTime && times ? porTime * times : null;
}

/**
 * Vagas do jogo pela regra efetiva "jogadores_por_jogo" (esporte → grupo → jogo).
 * Vagas para avulso = jogadores por jogo − fixos que ainda não disseram "não vou"
 * − avulsos confirmados. Sem a regra, o jogo não tem limite.
 */
export async function vagasDoEncontro(enc: { id: string; grupo_id: string }): Promise<Vagas> {
  const regras = await regrasEfetivas(enc);
  const capacidade = num(regras.jogadores_por_jogo?.valor);
  const capAvulsoAntigo = typeof regras.vagas_avulsas?.valor === "number" ? (regras.vagas_avulsas.valor as number) : null;
  const [{ data: pres, error }, { data: membros, error: e2 }] = await Promise.all([
    db().from("presenca").select("pessoa_id, tipo, resposta").eq("encontro_id", enc.id),
    db().from("membro").select("pessoa_id, papel, joga").eq("grupo_id", enc.grupo_id).eq("ativo", true).eq("situacao", "aprovado"),
  ]);
  if (error) throw error;
  if (e2) throw e2;
  const resposta = new Map((pres ?? []).map((p) => [p.pessoa_id, p]));
  const fixos = (membros ?? []).filter((m) => m.papel === "fixo" || (m.papel === "organizacao" && m.joga));
  const reservadosFixos = fixos.filter((m) => resposta.get(m.pessoa_id)?.resposta !== "nao_vou").length;
  const aprovados = new Set((membros ?? []).map((m) => m.pessoa_id));
  const fixosIds = new Set(fixos.map((m) => m.pessoa_id));
  const avulsosConfirmados = (pres ?? []).filter((p) => p.resposta === "vou" && aprovados.has(p.pessoa_id) && !fixosIds.has(p.pessoa_id)).length;
  const confirmados = (pres ?? []).filter((p) => p.resposta === "vou" && aprovados.has(p.pessoa_id)).length;

  let restantes: number | null = null;
  if (capacidade !== null) restantes = Math.max(0, capacidade - reservadosFixos - avulsosConfirmados);
  if (capAvulsoAntigo !== null) {
    const r = Math.max(0, capAvulsoAntigo - avulsosConfirmados);
    restantes = restantes === null ? r : Math.min(restantes, r);
  }
  return {
    capacidade, sugestao: sugestaoJogadores(regras), confirmados, reservadosFixos, avulsosConfirmados, restantes,
    limite: capacidade ?? capAvulsoAntigo, ocupadas: avulsosConfirmados,
  };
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
