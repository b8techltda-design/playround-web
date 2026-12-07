import "server-only";
import { db } from "./supabase/admin";

export type ItemPresenca = {
  pessoaId: string;
  nome: string;
  tipo: "fixo" | "avulso" | "organizacao";
  resposta: "vou" | "nao_vou" | "sem_resposta";
  respondidoEm: string | null;
  chegou: boolean;
  pagamento: "isento" | "pendente" | "pago" | null;
  valorCentavos: number;
};

export type ListaPresenca = {
  confirmados: ItemPresenca[];
  naoVao: ItemPresenca[];
  semResposta: ItemPresenca[];
  chegaram: number;
  /** Avulsos do grupo que ainda não estão neste jogo. */
  avulsosDoGrupo: { pessoaId: string; nome: string }[];
};

// Lista de presença do encontro: membros que jogam (fixos e organização) mais
// quem tem registro de presença (ex.: avulsos que confirmaram).
export async function listaDoEncontro(encontro: { id: string; grupo_id: string }): Promise<ListaPresenca> {
  const [{ data: membros, error: e1 }, { data: presencas, error: e2 }] = await Promise.all([
    db().from("membro").select("papel, joga, ativo, situacao, pessoa:pessoa_id(id,nome)").eq("grupo_id", encontro.grupo_id),
    db().from("presenca").select("pessoa_id, tipo, resposta, respondido_em, chegou, pagamento, valor_centavos, pessoa:pessoa_id(id,nome)").eq("encontro_id", encontro.id),
  ]);
  if (e1) throw e1;
  if (e2) throw e2;

  const porPessoa = new Map<string, ItemPresenca>();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  for (const m of (membros ?? []) as any[]) {
    if (!m.ativo || m.situacao !== "aprovado" || !m.joga || m.papel === "avulso" || !m.pessoa) continue;
    porPessoa.set(m.pessoa.id, {
      pessoaId: m.pessoa.id, nome: m.pessoa.nome, tipo: m.papel,
      resposta: "sem_resposta", respondidoEm: null, chegou: false, pagamento: null, valorCentavos: 0,
    });
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  // Só conta presença de quem é membro aprovado (pedido pendente não aparece).
  const aprovados = new Set(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ((membros ?? []) as any[]).filter((m) => m.ativo && m.situacao === "aprovado" && m.pessoa).map((m) => m.pessoa.id as string),
  );
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  for (const p of (presencas ?? []) as any[]) {
    if (!aprovados.has(p.pessoa_id)) continue;
    const base = porPessoa.get(p.pessoa_id);
    porPessoa.set(p.pessoa_id, {
      pessoaId: p.pessoa_id,
      nome: p.pessoa?.nome ?? base?.nome ?? "",
      tipo: base?.tipo === "organizacao" ? "organizacao" : p.tipo,
      resposta: p.resposta, respondidoEm: p.respondido_em, chegou: p.chegou, pagamento: p.pagamento, valorCentavos: p.valor_centavos ?? 0,
    });
  }

  const todos = [...porPessoa.values()];
  const porNome = (a: ItemPresenca, b: ItemPresenca) => a.nome.localeCompare(b.nome, "pt-BR", { numeric: true });
  // Confirmados na ordem de resposta (quem confirmou primeiro aparece primeiro).
  const confirmados = todos.filter((i) => i.resposta === "vou")
    .sort((a, b) => (a.respondidoEm ?? "").localeCompare(b.respondidoEm ?? "") || porNome(a, b));
  return {
    confirmados,
    naoVao: todos.filter((i) => i.resposta === "nao_vou").sort(porNome),
    semResposta: todos.filter((i) => i.resposta === "sem_resposta").sort(porNome),
    chegaram: todos.filter((i) => i.chegou).length,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    avulsosDoGrupo: ((membros ?? []) as any[])
      .filter((m) => m.ativo && m.situacao === "aprovado" && m.papel === "avulso" && m.pessoa && !porPessoa.has(m.pessoa.id))
      .map((m) => ({ pessoaId: m.pessoa.id as string, nome: m.pessoa.nome as string }))
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR", { numeric: true })),
  };
}

// Contagem rápida para os cards da agenda.
export async function resumoDosEncontros(ids: string[]): Promise<Map<string, { vou: number; chegou: number }>> {
  const mapa = new Map<string, { vou: number; chegou: number }>();
  if (!ids.length) return mapa;
  const { data, error } = await db().from("presenca").select("encontro_id, pessoa_id, resposta, chegou, encontro:encontro_id(grupo_id)").in("encontro_id", ids);
  if (error) throw error;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const grupos = [...new Set((data ?? []).map((p: any) => p.encontro?.grupo_id as string))];
  const { data: pend } = grupos.length
    ? await db().from("membro").select("grupo_id, pessoa_id").in("grupo_id", grupos).neq("situacao", "aprovado")
    : { data: [] };
  const fora = new Set((pend ?? []).map((m) => `${m.grupo_id}:${m.pessoa_id}`));
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  for (const p of (data ?? []) as any[]) {
    if (fora.has(`${p.encontro?.grupo_id}:${p.pessoa_id}`)) continue;
    const r = mapa.get(p.encontro_id) ?? { vou: 0, chegou: 0 };
    if (p.resposta === "vou") r.vou++;
    if (p.chegou) r.chegou++;
    mapa.set(p.encontro_id, r);
  }
  return mapa;
}

export function textoResumo(r?: { vou: number; chegou: number }): string {
  if (!r || (!r.vou && !r.chegou)) return "Sem confirmações ainda";
  const partes = [`${r.vou} ${r.vou === 1 ? "confirmado" : "confirmados"}`];
  if (r.chegou) partes.push(`${r.chegou} ${r.chegou === 1 ? "chegou" : "chegaram"}`);
  return partes.join(" · ");
}
