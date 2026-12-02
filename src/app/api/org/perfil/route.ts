import { NextResponse } from "next/server";
import { corpoJson, erro, rota, texto } from "@/lib/api";
import { organizadorAtual } from "@/lib/organizacao";
import { normalizarCelular } from "@/lib/celular";
import { db } from "@/lib/supabase/admin";
import { registrarConsentimento } from "@/lib/pessoas";
import { criarSessao } from "@/lib/sessao";
import { ipDaRequisicao } from "@/lib/requisicao";

// Primeiro acesso de um organizador novo: liga o e-mail a uma pessoa (nome + celular).
export const POST = rota(async (req: Request) => {
  const org = await organizadorAtual();
  if (!org) return erro(401, "Entre como organizador.");
  if (org.pessoa) return NextResponse.json({ ok: true });
  const corpo = await corpoJson(req);
  const nome = texto(corpo.nome, 80);
  const celular = normalizarCelular(texto(corpo.celular, 30));
  if (!nome) return erro(400, "Informe seu nome.");
  if (!celular) return erro(400, "Informe um celular válido, com DDD.");
  if (corpo.consentimento !== true) return erro(400, "É preciso aceitar o uso dos dados para continuar.");

  const { data: existente } = await db().from("pessoa").select("id,email").eq("celular", celular).maybeSingle();
  let pessoaId: string;
  if (existente) {
    if (existente.email && existente.email !== org.email) return erro(409, "Este celular já está ligado a outro e-mail.");
    await db().from("pessoa").update({ email: org.email, nome }).eq("id", existente.id);
    pessoaId = existente.id;
  } else {
    const { data, error } = await db().from("pessoa").insert({ nome, celular, email: org.email }).select("id").single();
    if (error) throw error;
    pessoaId = data.id;
  }
  await registrarConsentimento(pessoaId, ipDaRequisicao(req));
  await criarSessao(pessoaId);
  return NextResponse.json({ ok: true });
});
