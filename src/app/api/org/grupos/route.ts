import { NextResponse } from "next/server";
import { corpoJson, erro, rota, texto } from "@/lib/api";
import { organizadorAtual } from "@/lib/organizacao";
import { criarGrupo, gruposDaPessoa } from "@/lib/grupos";
import { db } from "@/lib/supabase/admin";

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

export const GET = rota(async () => {
  const org = await organizadorAtual();
  if (!org?.pessoa) return erro(401, "Entre como organizador.");
  return NextResponse.json({ grupos: await gruposDaPessoa(org.pessoa.id, "organizacao") });
});

export const POST = rota(async (req: Request) => {
  const org = await organizadorAtual();
  if (!org?.pessoa) return erro(401, "Entre como organizador.");
  const c = await corpoJson(req);
  const nome = texto(c.nome, 80);
  const modalidadeId = texto(c.modalidadeId, 40);
  const quadra = texto(c.quadra, 80);
  const diaSemana = Number(c.diaSemana);
  const horaInicio = texto(c.horaInicio, 5);
  const horaFim = texto(c.horaFim, 5);
  if (!nome) return erro(400, "Dê um nome ao grupo.");
  const { data: mod } = await db().from("modalidade").select("id").eq("id", modalidadeId).maybeSingle();
  if (!mod) return erro(400, "Escolha a modalidade.");
  if (typeof c.joga !== "boolean") return erro(400, "Responda se você também vai jogar.");
  if (c.acesso !== "aberto" && c.acesso !== "fechado") return erro(400, "Escolha quem pode entrar no grupo.");
  if (!quadra) return erro(400, "Informe a quadra.");
  if (!Number.isInteger(diaSemana) || diaSemana < 0 || diaSemana > 6) return erro(400, "Escolha o dia da semana.");
  if (!HORA.test(horaInicio) || !HORA.test(horaFim) || horaFim <= horaInicio) return erro(400, "Confira o horário de início e fim.");
  const id = await criarGrupo(org.pessoa.id, {
    nome, modalidadeId, joga: c.joga, quadra, repetir: c.repetir !== false, acesso: c.acesso, cep: texto(c.cep, 12) || undefined, endereco: texto(c.endereco, 160), diaSemana, horaInicio, horaFim,
  });
  return NextResponse.json({ id });
});
