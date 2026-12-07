import { NextResponse } from "next/server";
import { corpoJson, erro, rota, texto } from "@/lib/api";
import { exigirOrganizacao } from "@/lib/organizacao";
import { criarJogo } from "@/lib/encontros";
import { hojeBrasilia, somarDias } from "@/lib/datas";

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATA = /^\d{4}-\d{2}-\d{2}$/;

// Novo jogo no grupo: só uma vez ou repetindo toda semana.
export const POST = rota(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  await exigirOrganizacao(id);
  const c = await corpoJson(req);
  const data = texto(c.data, 10);
  const horaInicio = texto(c.horaInicio, 5);
  const horaFim = texto(c.horaFim, 5);
  const localId = texto(c.localId, 40) || null;
  const quadraNova = texto(c.quadraNova, 80) || null;
  const { data: hoje } = hojeBrasilia();
  if (!DATA.test(data) || isNaN(Date.parse(data))) return erro(400, "Escolha a data do jogo.");
  if (data < hoje) return erro(400, "A data já passou.");
  if (data > somarDias(hoje, 365)) return erro(400, "Escolha uma data dentro do próximo ano.");
  if (!HORA.test(horaInicio) || !HORA.test(horaFim) || horaFim <= horaInicio) return erro(400, "Confira o horário de início e fim.");
  if (!localId && !quadraNova) return erro(400, "Escolha ou informe a quadra.");
  const r = await criarJogo(id, { data, horaInicio, horaFim, localId, quadraNova, repetir: c.repetir === true });
  return NextResponse.json(r);
});
