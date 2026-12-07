import "server-only";
import { db } from "./supabase/admin";
import { hojeBrasilia } from "./datas";

/**
 * Regra do grupo:
 * - Fixos e organização que joga dividem o valor mensal das quadras usadas no mês.
 * - Avulsos pagam por jogo; o que foi pago no mês vira crédito do mês seguinte.
 * - O crédito do mês anterior é descontado do valor da quadra; se sobrar, a sobra segue adiante.
 * - Jogo cancelado não muda o custo (o valor da quadra é fixo no mês).
 */
export type ResumoMes = {
  mes: string; // AAAA-MM-01
  fechado: boolean;
  fechadoEm: string | null;
  quadras: { id: string; nome: string; valorMensalCentavos: number | null }[];
  faltaValorQuadra: boolean;
  custoQuadraCentavos: number;
  creditoAnteriorCentavos: number;
  aDividirCentavos: number;
  pessoasNaDivisao: { id: string; nome: string }[];
  valorPorPessoaCentavos: number;
  arrecadadoAvulsosCentavos: number;
  pagamentos: { encontroId: string; data: string; pessoaId: string; nome: string; valorCentavos: number; pagoEm: string }[];
  creditoParaProximoCentavos: number;
};

export function mesDe(data: string) {
  return data.slice(0, 7) + "-01";
}
export function somarMeses(mes: string, n: number) {
  const [a, m] = mes.split("-").map(Number);
  const d = new Date(Date.UTC(a, m - 1 + n, 1));
  return d.toISOString().slice(0, 10);
}
const inicioBrasilia = (mes: string) => `${mes}T00:00:00-03:00`;

async function custoDoMes(grupoId: string, mes: string) {
  const fim = somarMeses(mes, 1);
  const { data: encs, error } = await db()
    .from("encontro").select("local_id").eq("grupo_id", grupoId).gte("data", mes).lt("data", fim).not("local_id", "is", null);
  if (error) throw error;
  const ids = [...new Set((encs ?? []).map((e) => e.local_id as string))];
  if (!ids.length) return { quadras: [], custo: 0, falta: false };
  const { data: locais, error: e2 } = await db().from("local").select("id,nome,valor_mensal_centavos").in("id", ids).order("nome");
  if (e2) throw e2;
  const quadras = (locais ?? []).map((l) => ({ id: l.id, nome: l.nome, valorMensalCentavos: l.valor_mensal_centavos }));
  return {
    quadras,
    custo: quadras.reduce((s, q) => s + (q.valorMensalCentavos ?? 0), 0),
    falta: quadras.some((q) => q.valorMensalCentavos === null),
  };
}

async function pagamentosAvulsos(grupoId: string, mes: string) {
  const { data, error } = await db()
    .from("presenca")
    .select("valor_centavos, pago_em, pessoa_id, pessoa:pessoa_id(nome), encontro:encontro_id!inner(id, data, grupo_id)")
    .eq("encontro.grupo_id", grupoId)
    .eq("tipo", "avulso")
    .eq("pagamento", "pago")
    .gte("pago_em", inicioBrasilia(mes))
    .lt("pago_em", inicioBrasilia(somarMeses(mes, 1)))
    .order("pago_em");
  if (error) throw error;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (data ?? []).map((p: any) => ({
    encontroId: p.encontro.id, data: p.encontro.data, pessoaId: p.pessoa_id, nome: p.pessoa?.nome ?? "",
    valorCentavos: p.valor_centavos, pagoEm: p.pago_em,
  }));
}

async function pessoasNaDivisao(grupoId: string) {
  const { data, error } = await db()
    .from("membro").select("papel, joga, pessoa:pessoa_id(id,nome)").eq("grupo_id", grupoId).eq("ativo", true);
  if (error) throw error;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (data ?? []).filter((m: any) => m.papel === "fixo" || (m.papel === "organizacao" && m.joga))
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    .map((m: any) => ({ id: m.pessoa.id, nome: m.pessoa.nome }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR", { numeric: true }));
}

async function fechamento(grupoId: string, mes: string) {
  const { data, error } = await db().from("fechamento_mes").select("*").eq("grupo_id", grupoId).eq("mes", mes).maybeSingle();
  if (error) throw error;
  return data;
}

// Crédito que chega ao mês: o do fechamento do mês anterior, ou calculado em cascata
// (até 24 meses para trás, parando no primeiro mês fechado ou antes da criação do grupo).
async function creditoQueChega(grupoId: string, mes: string, criadoEm: string, profundidade = 0): Promise<number> {
  const anterior = somarMeses(mes, -1);
  if (profundidade > 24 || anterior < mesDe(criadoEm)) return 0;
  const f = await fechamento(grupoId, anterior);
  if (f) return f.credito_para_proximo_centavos;
  const [custo, pags, creditoAnt] = await Promise.all([
    custoDoMes(grupoId, anterior),
    pagamentosAvulsos(grupoId, anterior),
    creditoQueChega(grupoId, anterior, criadoEm, profundidade + 1),
  ]);
  const sobra = Math.max(0, creditoAnt - custo.custo);
  return pags.reduce((s, p) => s + p.valorCentavos, 0) + sobra;
}

export async function resumoDoMes(grupoId: string, mes: string): Promise<ResumoMes> {
  const { data: grupo, error } = await db().from("grupo").select("criado_em").eq("id", grupoId).single();
  if (error) throw error;
  const [f, custo, pags, pessoas] = await Promise.all([
    fechamento(grupoId, mes),
    custoDoMes(grupoId, mes),
    pagamentosAvulsos(grupoId, mes),
    pessoasNaDivisao(grupoId),
  ]);
  const arrecadado = pags.reduce((s, p) => s + p.valorCentavos, 0);

  if (f) {
    return {
      mes, fechado: true, fechadoEm: f.fechado_em,
      quadras: custo.quadras, faltaValorQuadra: false,
      custoQuadraCentavos: f.custo_quadra_centavos,
      creditoAnteriorCentavos: f.credito_anterior_centavos,
      aDividirCentavos: Math.max(0, f.custo_quadra_centavos - f.credito_anterior_centavos),
      pessoasNaDivisao: pessoas,
      valorPorPessoaCentavos: f.valor_por_pessoa_centavos,
      arrecadadoAvulsosCentavos: f.arrecadado_avulsos_centavos,
      pagamentos: pags,
      creditoParaProximoCentavos: f.credito_para_proximo_centavos,
    };
  }

  const credito = await creditoQueChega(grupoId, mes, grupo.criado_em);
  const aDividir = Math.max(0, custo.custo - credito);
  const sobra = Math.max(0, credito - custo.custo);
  return {
    mes, fechado: false, fechadoEm: null,
    quadras: custo.quadras, faltaValorQuadra: custo.falta,
    custoQuadraCentavos: custo.custo,
    creditoAnteriorCentavos: credito,
    aDividirCentavos: aDividir,
    pessoasNaDivisao: pessoas,
    valorPorPessoaCentavos: pessoas.length ? Math.ceil(aDividir / pessoas.length) : 0,
    arrecadadoAvulsosCentavos: arrecadado,
    pagamentos: pags,
    creditoParaProximoCentavos: arrecadado + sobra,
  };
}

export async function fecharMes(grupoId: string, mes: string, pessoaId: string) {
  const r = await resumoDoMes(grupoId, mes);
  if (r.fechado) return r;
  const { error } = await db().from("fechamento_mes").insert({
    grupo_id: grupoId, mes,
    custo_quadra_centavos: r.custoQuadraCentavos,
    credito_anterior_centavos: r.creditoAnteriorCentavos,
    arrecadado_avulsos_centavos: r.arrecadadoAvulsosCentavos,
    pessoas_na_divisao: r.pessoasNaDivisao.length,
    valor_por_pessoa_centavos: r.valorPorPessoaCentavos,
    credito_para_proximo_centavos: r.creditoParaProximoCentavos,
    fechado_por_pessoa_id: pessoaId,
  });
  if (error) throw error;
  return resumoDoMes(grupoId, mes);
}

export async function reabrirMes(grupoId: string, mes: string) {
  const { error } = await db().from("fechamento_mes").delete().eq("grupo_id", grupoId).eq("mes", mes);
  if (error) throw error;
}

// Avulsos que ainda devem (qualquer mês).
export async function pendentesDoGrupo(grupoId: string) {
  const { data, error } = await db()
    .from("presenca")
    .select("valor_centavos, pessoa_id, pessoa:pessoa_id(nome), encontro:encontro_id!inner(id, data, grupo_id)")
    .eq("encontro.grupo_id", grupoId)
    .eq("tipo", "avulso")
    .eq("pagamento", "pendente")
    .lte("encontro.data", hojeBrasilia().data);
  if (error) throw error;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (data ?? []).map((p: any) => ({
    encontroId: p.encontro.id, data: p.encontro.data, pessoaId: p.pessoa_id, nome: p.pessoa?.nome ?? "", valorCentavos: p.valor_centavos,
  })).sort((a, b) => a.data.localeCompare(b.data) || a.nome.localeCompare(b.nome));
}
