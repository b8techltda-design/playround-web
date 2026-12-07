import "server-only";
import { db } from "./supabase/admin";
import { diaDaSemana, hojeBrasilia, somarDias } from "./datas";

export const SEMANAS_A_FRENTE = 8;

export type Encontro = {
  id: string;
  grupo_id: string;
  agenda_id: string | null;
  data: string;
  hora_inicio: string;
  hora_fim: string;
  status: "agendado" | "aberto" | "em_quadra" | "encerrado" | "cancelado";
  vagas_avulsas: number;
  token_link: string;
  motivo_cancelamento: string | null;
  local: { nome: string; endereco: string | null } | null;
};

const CAMPOS =
  "id,grupo_id,agenda_id,data,hora_inicio,hora_fim,status,vagas_avulsas,token_link,motivo_cancelamento,local:local_id(nome,endereco)";

type Agenda = {
  id: string; grupo_id: string; local_id: string | null; dia_semana: number;
  hora_inicio: string; hora_fim: string; vigencia_inicio: string; vigencia_fim: string | null;
};

// Garante (de forma idempotente) os encontros das próximas 8 semanas de cada agenda do grupo.
// Datas já existentes não são alteradas, então edições e cancelamentos são preservados.
export async function garantirEncontros(grupoId: string) {
  const { data: agendas } = await db().from("agenda").select("*").eq("grupo_id", grupoId);
  if (!agendas?.length) return;
  const { data: hoje, hora } = hojeBrasilia();
  const limite = somarDias(hoje, SEMANAS_A_FRENTE * 7 - 1);
  const novos: Record<string, unknown>[] = [];
  for (const a of agendas as Agenda[]) {
    let d = somarDias(hoje, (a.dia_semana - diaDaSemana(hoje) + 7) % 7);
    if (d === hoje && hora >= a.hora_fim.slice(0, 5)) d = somarDias(d, 7);
    for (; d <= limite; d = somarDias(d, 7)) {
      if (d < a.vigencia_inicio || (a.vigencia_fim && d > a.vigencia_fim)) continue;
      novos.push({
        grupo_id: a.grupo_id, agenda_id: a.id, data: d,
        hora_inicio: a.hora_inicio, hora_fim: a.hora_fim, local_id: a.local_id,
      });
    }
  }
  if (novos.length) {
    const { error } = await db().from("encontro").upsert(novos, { onConflict: "agenda_id,data", ignoreDuplicates: true });
    if (error) throw error;
  }
}

// Encontros de hoje em diante (inclui cancelados, que continuam aparecendo).
// Encontros de hoje até o fim da janela de 8 semanas (inclui cancelados e jogos avulsos).
export async function listarEncontros(grupoId: string, limite = 60): Promise<Encontro[]> {
  const { data: hoje } = hojeBrasilia();
  const fim = somarDias(hoje, SEMANAS_A_FRENTE * 7 - 1);
  const { data, error } = await db()
    .from("encontro").select(CAMPOS).eq("grupo_id", grupoId).gte("data", hoje).lte("data", fim)
    .order("data").order("hora_inicio").limit(limite);
  if (error) throw error;
  return data as unknown as Encontro[];
}

export async function proximoEncontro(grupoId: string): Promise<Encontro | null> {
  const { data: hoje } = hojeBrasilia();
  const { data, error } = await db()
    .from("encontro").select(CAMPOS).eq("grupo_id", grupoId).gte("data", hoje)
    .order("data").order("hora_inicio").limit(1);
  if (error) throw error;
  return (data?.[0] as unknown as Encontro) ?? null;
}

export type NovoJogo = {
  data: string; // AAAA-MM-DD
  horaInicio: string;
  horaFim: string;
  localId?: string | null;
  quadraNova?: string | null;
  repetir: boolean; // true = toda semana nesse dia e horário
};

// Cria um jogo no grupo: só uma vez, ou repetindo toda semana (gera as próximas 8 semanas).
export async function criarJogo(grupoId: string, j: NovoJogo): Promise<{ encontroId: string | null }> {
  let localId = j.localId ?? null;
  if (localId) {
    const { data: l, error } = await db().from("local").select("id").eq("id", localId).eq("grupo_id", grupoId).maybeSingle();
    if (error) throw error;
    if (!l) throw new Error("Quadra não pertence ao grupo");
  } else if (j.quadraNova) {
    const { data: l, error } = await db().from("local").insert({ grupo_id: grupoId, nome: j.quadraNova }).select("id").single();
    if (error) throw error;
    localId = l.id;
  }
  if (j.repetir) {
    const { data: a, error } = await db().from("agenda").insert({
      grupo_id: grupoId, local_id: localId, dia_semana: diaDaSemana(j.data),
      hora_inicio: j.horaInicio, hora_fim: j.horaFim, vigencia_inicio: j.data,
    }).select("id").single();
    if (error) throw error;
    await garantirEncontros(grupoId);
    const { data: e } = await db().from("encontro").select("id").eq("agenda_id", a.id).eq("data", j.data).maybeSingle();
    return { encontroId: e?.id ?? null };
  }
  const { data: e, error } = await db().from("encontro").insert({
    grupo_id: grupoId, data: j.data, hora_inicio: j.horaInicio, hora_fim: j.horaFim, local_id: localId,
  }).select("id").single();
  if (error) throw error;
  return { encontroId: e.id };
}

export type AgendaResumo = {
  id: string; dia_semana: number; hora_inicio: string; hora_fim: string;
  vigencia_fim: string | null; local: { nome: string } | null; ativa: boolean;
};

export async function listarAgendas(grupoId: string): Promise<AgendaResumo[]> {
  const { data: hoje } = hojeBrasilia();
  const { data, error } = await db()
    .from("agenda").select("id,dia_semana,hora_inicio,hora_fim,vigencia_fim,local:local_id(nome)")
    .eq("grupo_id", grupoId).order("dia_semana").order("hora_inicio");
  if (error) throw error;
  return (data ?? []).map((a) => ({
    ...(a as unknown as AgendaResumo),
    ativa: !a.vigencia_fim || a.vigencia_fim > hoje,
  }));
}

// Para de agendar automaticamente: encerra a agenda hoje e remove os jogos futuros
// dela que ainda não têm nenhuma resposta. Jogos com respostas são mantidos.
export async function pararAgenda(agendaId: string): Promise<{ removidos: number; mantidos: number }> {
  const { data: hoje } = hojeBrasilia();
  const { error } = await db().from("agenda").update({ vigencia_fim: hoje }).eq("id", agendaId);
  if (error) throw error;
  const { data: futuros, error: e2 } = await db()
    .from("encontro").select("id, status, presenca(count)").eq("agenda_id", agendaId).gt("data", hoje);
  if (e2) throw e2;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const semRespostas = (futuros ?? []).filter((f: any) => f.status === "agendado" && !(f.presenca?.[0]?.count > 0)).map((f) => f.id);
  if (semRespostas.length) {
    const { error: e3 } = await db().from("encontro").delete().in("id", semRespostas);
    if (e3) throw e3;
  }
  return { removidos: semRespostas.length, mantidos: (futuros?.length ?? 0) - semRespostas.length };
}

// Volta a repetir uma agenda encerrada.
export async function retomarAgenda(agendaId: string, grupoId: string) {
  const { error } = await db().from("agenda").update({ vigencia_fim: null }).eq("id", agendaId);
  if (error) throw error;
  await garantirEncontros(grupoId);
}

export async function encontroPorToken(token: string) {
  if (!/^[a-f0-9]{64}$/.test(token)) return null;
  const { data, error } = await db()
    .from("encontro").select(`${CAMPOS},grupo:grupo_id(id,nome)`).eq("token_link", token).maybeSingle();
  if (error) throw error;
  return data as unknown as (Encontro & { grupo: { id: string; nome: string } }) | null;
}

export async function encontroPorId(id: string) {
  const { data, error } = await db().from("encontro").select(`${CAMPOS},grupo:grupo_id(id,nome)`).eq("id", id).maybeSingle();
  if (error) throw error;
  return data as unknown as (Encontro & { grupo: { id: string; nome: string } }) | null;
}

export const ROTULO_STATUS: Record<Encontro["status"], string> = {
  agendado: "Agendado",
  aberto: "Confirmações abertas",
  em_quadra: "Em quadra",
  encerrado: "Encerrado",
  cancelado: "Cancelado",
};
