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
export async function listarEncontros(grupoId: string, limite = SEMANAS_A_FRENTE): Promise<Encontro[]> {
  const { data: hoje } = hojeBrasilia();
  const { data, error } = await db()
    .from("encontro").select(CAMPOS).eq("grupo_id", grupoId).gte("data", hoje)
    .order("data").order("hora_inicio").limit(limite);
  if (error) throw error;
  return data as unknown as Encontro[];
}

export async function proximoEncontro(grupoId: string): Promise<Encontro | null> {
  const lista = await listarEncontros(grupoId, 1);
  return lista[0] ?? null;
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
