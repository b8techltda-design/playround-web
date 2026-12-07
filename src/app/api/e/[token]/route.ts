import { NextResponse } from "next/server";
import { corpoJson, erro, rota, texto } from "@/lib/api";
import { encontroPorToken } from "@/lib/encontros";
import { normalizarCelular } from "@/lib/celular";
import { obterOuCriarPessoa, registrarConsentimento } from "@/lib/pessoas";
import { criarSessao, pessoaDaSessao } from "@/lib/sessao";
import { ipDaRequisicao } from "@/lib/requisicao";
import { dataCurta, faixaHorario } from "@/lib/datas";

// Dados públicos do encontro (para a tela e o app nativo).
export const GET = rota(async (_req: Request, ctx: { params: Promise<{ token: string }> }) => {
  const { token } = await ctx.params;
  const e = await encontroPorToken(token);
  if (!e) return erro(404, "Encontro não encontrado.");
  return NextResponse.json({
    grupo: e.grupo.nome,
    data: e.data,
    quando: `${dataCurta(e.data)} · ${faixaHorario(e.hora_inicio, e.hora_fim)}`,
    local: e.local?.nome ?? null,
    status: e.status,
    motivo_cancelamento: e.motivo_cancelamento,
    identificado: !!(await pessoaDaSessao()),
  });
});

// Primeiro acesso pelo link do encontro: nome + celular + consentimento.
// Só identifica; quem não é do grupo entra como avulso ao responder "vou".
export const POST = rota(async (req: Request, ctx: { params: Promise<{ token: string }> }) => {
  const { token } = await ctx.params;
  const e = await encontroPorToken(token);
  if (!e) return erro(404, "Encontro não encontrado.");
  const c = await corpoJson(req);
  const nome = texto(c.nome, 80);
  const celular = normalizarCelular(texto(c.celular, 30));
  if (!nome) return erro(400, "Informe seu nome.");
  if (!celular) return erro(400, "Informe um celular válido, com DDD.");
  if (c.consentimento !== true) return erro(400, "É preciso aceitar o uso dos dados para continuar.");
  const pessoa = await obterOuCriarPessoa(nome, celular);
  await registrarConsentimento(pessoa.id, ipDaRequisicao(req));
  await criarSessao(pessoa.id);
  return NextResponse.json({ ok: true });
});
