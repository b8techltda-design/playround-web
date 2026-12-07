import { NextResponse } from "next/server";
import { corpoJson, erro, rota, texto } from "@/lib/api";
import { grupoPorConvite, entrarNoGrupo } from "@/lib/grupos";
import { normalizarCelular } from "@/lib/celular";
import { obterOuCriarPessoa, registrarConsentimento } from "@/lib/pessoas";
import { criarSessao } from "@/lib/sessao";
import { ipDaRequisicao } from "@/lib/requisicao";
import { log } from "@/lib/log";

// Fixo entra sozinho no grupo pelo link de convite: só nome, celular e consentimento.
export const POST = rota(async (req: Request, ctx: { params: Promise<{ token: string }> }) => {
  const { token } = await ctx.params;
  const grupo = await grupoPorConvite(token);
  if (!grupo) return erro(404, "Convite inválido.");
  const c = await corpoJson(req);
  const nome = texto(c.nome, 80);
  const celular = normalizarCelular(texto(c.celular, 30));
  if (!nome) return erro(400, "Informe seu nome.");
  if (!celular) return erro(400, "Informe um celular válido, com DDD.");
  if (c.consentimento !== true) return erro(400, "É preciso aceitar o uso dos dados para continuar.");
  const pessoa = await obterOuCriarPessoa(nome, celular);
  await registrarConsentimento(pessoa.id, ipDaRequisicao(req));
  const situacao = await entrarNoGrupo(grupo.id, pessoa.id, "fixo");
  await criarSessao(pessoa.id);
  log.info("entrada por convite", { grupo: grupo.id, situacao });
  return NextResponse.json({ ok: true, situacao });
});
