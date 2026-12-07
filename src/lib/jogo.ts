import "server-only";
import { randomInt } from "node:crypto";
import { db } from "./supabase/admin";
import { regrasEfetivas } from "./regras";
import { calcularPlacar, proximaPartida, regrasDoPlacar, sortearTimes, type EstadoPlacar } from "./placar-core";

export const LETRAS = ["A", "B", "C", "D"] as const;
export class ErroJogo extends Error {
  constructor(public status: number, msg: string) { super(msg); }
}

type Enc = { id: string; grupo_id: string; status: string };
export type TimeJogo = { id: string; letra: string; jogadores: { pessoaId: string; nome: string }[] };
export type PartidaJogo = {
  id: string; ordem: number; status: string; timeA: string | null; timeB: string | null;
  vencedor: string | null; placar: EstadoPlacar;
};

async function formacaoAtual(encontroId: string) {
  const { data, error } = await db().from("formacao").select("id").eq("encontro_id", encontroId).order("criado_em", { ascending: false }).limit(1);
  if (error) throw error;
  return data?.[0]?.id as string | undefined;
}

export async function timesDoJogo(encontroId: string): Promise<{ formacaoId: string | null; times: TimeJogo[] }> {
  const formacaoId = await formacaoAtual(encontroId);
  if (!formacaoId) return { formacaoId: null, times: [] };
  const { data, error } = await db().from("time")
    .select("id, letra, time_jogador(pessoa:pessoa_id(id,nome))").eq("formacao_id", formacaoId).order("letra");
  if (error) throw error;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return { formacaoId, times: (data ?? []).map((t: any) => ({
    id: t.id, letra: t.letra,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    jogadores: (t.time_jogador ?? []).map((j: any) => ({ pessoaId: j.pessoa.id, nome: j.pessoa.nome }))
      .sort((a: { nome: string }, b: { nome: string }) => a.nome.localeCompare(b.nome, "pt-BR", { numeric: true })),
  })) };
}

async function pontosDaPartida(partidaId: string) {
  const { data, error } = await db().from("lancamento").select("time_id").eq("partida_id", partidaId).eq("desfeito", false).eq("tipo", "ponto").order("criado_em");
  if (error) throw error;
  return data ?? [];
}

export async function partidasDoJogo(enc: Enc): Promise<PartidaJogo[]> {
  const formacaoId = await formacaoAtual(enc.id);
  if (!formacaoId) return [];
  const regras = regrasDoPlacar(await regrasEfetivas(enc));
  const { data, error } = await db().from("partida")
    .select("id, ordem, status, time_a_id, time_b_id, vencedor_time_id").eq("encontro_id", enc.id).neq("status", "cancelada").order("ordem");
  if (error) throw error;
  const out: PartidaJogo[] = [];
  for (const p of data ?? []) {
    const pts = await pontosDaPartida(p.id);
    out.push({
      id: p.id, ordem: p.ordem, status: p.status, timeA: p.time_a_id, timeB: p.time_b_id, vencedor: p.vencedor_time_id,
      placar: calcularPlacar(pts.map((x) => ({ time: x.time_id === p.time_a_id ? "a" as const : "b" as const })), regras),
    });
  }
  return out;
}

// Sorteio com quem chegou. Pode refazer enquanto nenhuma partida tiver ponto.
export async function sortear(enc: Enc) {
  if (enc.status === "cancelado" || enc.status === "encerrado") throw new ErroJogo(409, "Este jogo não está aberto.");
  const { data: partidas } = await db().from("partida").select("id").eq("encontro_id", enc.id);
  if (partidas?.length) {
    const { count } = await db().from("lancamento").select("id", { count: "exact", head: true })
      .in("partida_id", partidas.map((p) => p.id)).eq("desfeito", false);
    if ((count ?? 0) > 0) throw new ErroJogo(409, "Já há pontos marcados. Encerre o jogo para sortear de novo.");
    await db().from("partida").delete().eq("encontro_id", enc.id);
  }
  const [{ data: pres, error }, { data: membros, error: e2 }] = await Promise.all([
    db().from("presenca").select("pessoa_id").eq("encontro_id", enc.id).eq("chegou", true),
    db().from("membro").select("pessoa_id").eq("grupo_id", enc.grupo_id).eq("ativo", true).eq("situacao", "aprovado"),
  ]);
  if (error) throw error;
  if (e2) throw e2;
  const aprovados = new Set((membros ?? []).map((m) => m.pessoa_id));
  const presentes = (pres ?? []).map((p) => p.pessoa_id).filter((id) => aprovados.has(id));
  if (presentes.length < 2) throw new ErroJogo(409, "Marque a chegada de pelo menos 2 pessoas na aba Quadra.");

  const r = await regrasEfetivas(enc);
  const porTime = Number(r.jogadores_por_time?.valor) || 2;
  const times = sortearTimes(presentes, porTime, LETRAS.length, () => randomInt(0, 1_000_000) / 1_000_000);

  await db().from("formacao").delete().eq("encontro_id", enc.id);
  const { data: f, error: e3 } = await db().from("formacao").insert({ encontro_id: enc.id, criterio: "sorteio" }).select("id").single();
  if (e3) throw e3;
  const { data: ts, error: e4 } = await db().from("time").insert(times.map((_, i) => ({ formacao_id: f.id, letra: LETRAS[i] }))).select("id, letra");
  if (e4) throw e4;
  const porLetra = new Map((ts ?? []).map((t) => [t.letra, t.id]));
  const linhas = times.flatMap((jog, i) => jog.map((pessoa_id) => ({ time_id: porLetra.get(LETRAS[i])!, pessoa_id })));
  const { error: e5 } = await db().from("time_jogador").insert(linhas);
  if (e5) throw e5;
  await db().from("encontro").update({ status: "em_quadra" }).eq("id", enc.id);
  return timesDoJogo(enc.id);
}

export async function moverJogador(enc: Enc, pessoaId: string, timeId: string) {
  const { formacaoId, times } = await timesDoJogo(enc.id);
  if (!formacaoId || !times.some((t) => t.id === timeId)) throw new ErroJogo(404, "Time não encontrado.");
  const atual = times.find((t) => t.jogadores.some((j) => j.pessoaId === pessoaId));
  if (!atual) throw new ErroJogo(404, "Jogador não está nos times.");
  const { error } = await db().from("time_jogador").update({ time_id: timeId }).eq("time_id", atual.id).eq("pessoa_id", pessoaId);
  if (error) throw error;
}

export async function iniciarProxima(enc: Enc, operadorId: string) {
  if (enc.status !== "em_quadra") throw new ErroJogo(409, "Sorteie os times para começar.");
  const { times } = await timesDoJogo(enc.id);
  const partidas = await partidasDoJogo(enc);
  if (partidas.some((p) => p.status === "em_andamento")) throw new ErroJogo(409, "Já há uma partida em andamento.");
  const r = await regrasEfetivas(enc);
  const limite = Number(r.limite_partidas_seguidas?.valor) || 2;
  const historico = partidas.filter((p) => p.status === "encerrada" && p.timeA && p.timeB)
    .map((p) => ({ ordem: p.ordem, timeA: p.timeA!, timeB: p.timeB!, vencedor: p.vencedor }));
  const par = proximaPartida(times.map((t) => t.id), historico, limite);
  if (!par) throw new ErroJogo(409, "São precisos pelo menos 2 times.");
  const ordem = (partidas.at(-1)?.ordem ?? 0) + 1;
  const { data: p, error } = await db().from("partida").insert({
    encontro_id: enc.id, ordem, time_a_id: par[0], time_b_id: par[1],
    operador_pessoa_id: operadorId, status: "em_andamento", iniciada_em: new Date().toISOString(),
  }).select("id").single();
  if (error) throw error;
  const participantes = times.filter((t) => par.includes(t.id)).flatMap((t) => t.jogadores.map((j) => ({ partida_id: p.id, pessoa_id: j.pessoaId, time_id: t.id })));
  if (participantes.length) await db().from("participacao").insert(participantes);
  return p.id as string;
}

async function partidaComEncontro(partidaId: string) {
  const { data, error } = await db().from("partida")
    .select("id, status, time_a_id, time_b_id, encontro:encontro_id(id, grupo_id, status)").eq("id", partidaId).maybeSingle();
  if (error) throw error;
  if (!data) throw new ErroJogo(404, "Partida não encontrada.");
  return data as unknown as { id: string; status: string; time_a_id: string; time_b_id: string; encontro: Enc };
}
export async function grupoDaPartida(partidaId: string) {
  return (await partidaComEncontro(partidaId)).encontro.grupo_id;
}

async function atualizarFim(p: { id: string; time_a_id: string; time_b_id: string; encontro: Enc }) {
  const regras = regrasDoPlacar(await regrasEfetivas(p.encontro));
  const pts = await pontosDaPartida(p.id);
  const estado = calcularPlacar(pts.map((x) => ({ time: x.time_id === p.time_a_id ? "a" as const : "b" as const })), regras);
  await db().from("partida").update(estado.encerrada
    ? { status: "encerrada", vencedor_time_id: estado.vencedor === "a" ? p.time_a_id : p.time_b_id, encerrada_em: new Date().toISOString() }
    : { status: "em_andamento", vencedor_time_id: null, encerrada_em: null }).eq("id", p.id);
  return estado;
}

export async function marcarPonto(partidaId: string, timeId: string, operadorId: string) {
  const p = await partidaComEncontro(partidaId);
  if (p.status !== "em_andamento") throw new ErroJogo(409, "Esta partida não está em andamento.");
  if (timeId !== p.time_a_id && timeId !== p.time_b_id) throw new ErroJogo(400, "Time não está nesta partida.");
  const regras = regrasDoPlacar(await regrasEfetivas(p.encontro));
  const pts = await pontosDaPartida(p.id);
  const set = calcularPlacar(pts.map((x) => ({ time: x.time_id === p.time_a_id ? "a" as const : "b" as const })), regras).setAtual;
  const { error } = await db().from("lancamento").insert({ partida_id: p.id, time_id: timeId, set_numero: set, tipo: "ponto", pessoa_id: operadorId });
  if (error) throw error;
  return atualizarFim(p);
}

export async function desfazerPonto(partidaId: string) {
  const p = await partidaComEncontro(partidaId);
  const { data, error } = await db().from("lancamento").select("id").eq("partida_id", p.id).eq("desfeito", false).order("criado_em", { ascending: false }).limit(1);
  if (error) throw error;
  if (!data?.length) throw new ErroJogo(409, "Não há ponto para desfazer.");
  await db().from("lancamento").update({ desfeito: true }).eq("id", data[0].id);
  return atualizarFim(p);
}

// Encerra o dia: fecha a partida em andamento (sem vencedor se estiver no meio) e o jogo.
export async function encerrarJogo(enc: Enc) {
  await db().from("partida").update({ status: "encerrada", encerrada_em: new Date().toISOString() }).eq("encontro_id", enc.id).eq("status", "em_andamento");
  await db().from("encontro").update({ status: "encerrado" }).eq("id", enc.id);
}

export async function estadoDoJogo(enc: Enc) {
  const [{ times }, partidas, regras] = await Promise.all([timesDoJogo(enc.id), partidasDoJogo(enc), regrasEfetivas(enc)]);
  return { status: enc.status, times, partidas, atual: partidas.find((p) => p.status === "em_andamento") ?? null, regras: regrasDoPlacar(regras) };
}
