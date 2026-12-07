import { NextResponse } from "next/server";
import { corpoJson, erro, rota, texto } from "@/lib/api";
import { exigirOrganizacao } from "@/lib/organizacao";
import { encontroPorId } from "@/lib/encontros";
import { db } from "@/lib/supabase/admin";
import { listaDoEncontro } from "@/lib/presencas";

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

// Detalhe do encontro com a lista de presença.
export const GET = rota(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const enc = await encontroPorId(id);
  if (!enc) return erro(404, "Encontro não encontrado.");
  await exigirOrganizacao(enc.grupo_id);
  return NextResponse.json({ encontro: enc, presenca: await listaDoEncontro(enc) });
});

// Editar o horário de um encontro.
export const PATCH = rota(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const enc = await encontroPorId(id);
  if (!enc) return erro(404, "Encontro não encontrado.");
  await exigirOrganizacao(enc.grupo_id);
  const c = await corpoJson(req);
  // Ajuste só deste jogo: jogadores por jogo (camada "encontro" da regra).
  if (c.jogadoresPorJogo !== undefined) {
    const { data: atual, error: eR } = await db().from("encontro").select("regras_do_encontro").eq("id", id).single();
    if (eR) throw eR;
    const regras: Record<string, unknown> = { ...(atual.regras_do_encontro ?? {}) };
    if (c.jogadoresPorJogo === "" || c.jogadoresPorJogo === null) delete regras.jogadores_por_jogo;
    else {
      const n = Number(c.jogadoresPorJogo);
      if (!Number.isInteger(n) || n < 2 || n > 200) return erro(400, "Jogadores neste jogo: use um número de 2 a 200.");
      regras.jogadores_por_jogo = n;
    }
    const { error: eU } = await db().from("encontro").update({ regras_do_encontro: Object.keys(regras).length ? regras : null }).eq("id", id);
    if (eU) throw eU;
    if (c.horaInicio === undefined) return NextResponse.json({ ok: true });
  }
  const inicio = texto(c.horaInicio, 5);
  const fim = texto(c.horaFim, 5);
  if (!HORA.test(inicio) || !HORA.test(fim) || fim <= inicio) return erro(400, "Confira o horário de início e fim.");
  const { error } = await db().from("encontro").update({ hora_inicio: inicio, hora_fim: fim }).eq("id", id);
  if (error) throw error;
  return NextResponse.json({ ok: true });
});
