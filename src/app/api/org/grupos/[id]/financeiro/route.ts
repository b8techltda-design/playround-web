import { NextResponse } from "next/server";
import { corpoJson, erro, rota } from "@/lib/api";
import { exigirOrganizacao } from "@/lib/organizacao";
import { fecharMes, reabrirMes, resumoDoMes } from "@/lib/financeiro";

const MES = /^\d{4}-(0[1-9]|1[0-2])-01$/;

export const GET = rota(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  await exigirOrganizacao(id);
  const mes = new URL(req.url).searchParams.get("mes") ?? "";
  if (!MES.test(mes)) return erro(400, "Mês inválido (use AAAA-MM-01).");
  return NextResponse.json(await resumoDoMes(id, mes));
});

// Fechar (guarda a foto dos números) ou reabrir o mês.
export const POST = rota(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const org = await exigirOrganizacao(id);
  const c = await corpoJson(req);
  const mes = typeof c.mes === "string" ? c.mes : "";
  if (!MES.test(mes)) return erro(400, "Mês inválido.");
  if (c.acao === "fechar") return NextResponse.json(await fecharMes(id, mes, org.pessoa.id));
  if (c.acao === "reabrir") {
    await reabrirMes(id, mes);
    return NextResponse.json({ ok: true });
  }
  return erro(400, "Ação inválida.");
});
