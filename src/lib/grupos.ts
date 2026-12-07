import "server-only";
import { db } from "./supabase/admin";
import { garantirEncontros } from "./encontros";
import { diaDaSemana, hojeBrasilia, somarDias } from "./datas";
import { consultarCep } from "./cep";

export type Acesso = "aberto" | "fechado";
export type Grupo = { id: string; nome: string; homologacao: boolean; token_convite: string; acesso: Acesso; modalidade: { nome: string } | null };

export async function gruposDaPessoa(pessoaId: string, papel?: "organizacao") {
  let q = db()
    .from("membro")
    .select("papel, grupo:grupo_id(id,nome,homologacao,token_convite,acesso,modalidade:modalidade_id(nome))")
    .eq("pessoa_id", pessoaId)
    .eq("ativo", true)
    .eq("situacao", "aprovado");
  if (papel) q = q.eq("papel", papel);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []).map((m) => ({ papel: m.papel as string, grupo: m.grupo as unknown as Grupo }));
}

export async function grupoPorId(id: string) {
  const { data, error } = await db()
    .from("grupo")
    .select("id,nome,homologacao,token_convite,acesso,modalidade:modalidade_id(nome)")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data as unknown as Grupo | null;
}

export async function grupoPorConvite(token: string) {
  if (!/^[a-f0-9]{64}$/.test(token)) return null;
  const { data, error } = await db()
    .from("grupo")
    .select("id,nome,homologacao,token_convite,acesso,modalidade:modalidade_id(nome)")
    .eq("token_convite", token)
    .maybeSingle();
  if (error) throw error;
  return data as unknown as Grupo | null;
}

// Modalidades com o padrão do esporte para jogadores por time e times em quadra.
export async function modalidades() {
  const { data } = await db().from("modalidade").select("id,nome,regras_oficiais").order("nome");
  return (data ?? []).map((m) => ({
    id: m.id as string,
    nome: m.nome as string,
    jogadoresPorTime: Number(m.regras_oficiais?.jogadores_por_time) || null,
    timesEmQuadra: Number(m.regras_oficiais?.times_em_quadra) || null,
  }));
}

export type NovoGrupo = {
  nome: string;
  modalidadeId: string;
  joga: boolean;
  quadra: string;
  endereco?: string;
  diaSemana: number;
  horaInicio: string;
  horaFim: string;
  repetir?: boolean; // padrão: true (toda semana)
  acesso: Acesso;
  cep?: string;
  jogadoresPorTime?: number;
  jogadoresPorJogo?: number;
};

export async function criarGrupo(organizadorId: string, g: NovoGrupo) {
  const { data: grupo, error } = await db()
    .from("grupo").insert({
      nome: g.nome, modalidade_id: g.modalidadeId, acesso: g.acesso,
      regras_personalizadas: {
        ...(g.jogadoresPorTime ? { jogadores_por_time: g.jogadoresPorTime } : {}),
        ...(g.jogadoresPorJogo ? { jogadores_por_jogo: g.jogadoresPorJogo } : {}),
      },
    }).select("id").single();
  if (error) throw error;
  try {
    const { error: eM } = await db().from("membro").insert({
      grupo_id: grupo.id, pessoa_id: organizadorId, papel: "organizacao", joga: g.joga,
    });
    if (eM) throw eM;
    const { data: local, error: eL } = await db()
      .from("local").insert({
        grupo_id: grupo.id, nome: g.quadra, endereco: g.endereco || null,
        ...(g.cep ? await (async () => {
          const end = await consultarCep(g.cep);
          return end ? { cep: end.cep, bairro: end.bairro || null, cidade: end.cidade, uf: end.uf, ibge: end.ibge || null } : {};
        })() : {}),
      }).select("id").single();
    if (eL) throw eL;
    if (g.repetir === false) {
      // Só um jogo: no próximo dia escolhido (hoje, se ainda não passou do horário).
      const { data: hoje, hora } = hojeBrasilia();
      let d = somarDias(hoje, (g.diaSemana - diaDaSemana(hoje) + 7) % 7);
      if (d === hoje && hora >= g.horaFim) d = somarDias(d, 7);
      const { error: eE } = await db().from("encontro").insert({
        grupo_id: grupo.id, data: d, hora_inicio: g.horaInicio, hora_fim: g.horaFim, local_id: local.id,
      });
      if (eE) throw eE;
    } else {
      const { error: eA } = await db().from("agenda").insert({
        grupo_id: grupo.id, local_id: local.id, dia_semana: g.diaSemana,
        hora_inicio: g.horaInicio, hora_fim: g.horaFim,
      });
      if (eA) throw eA;
      await garantirEncontros(grupo.id);
    }
  } catch (e) {
    await db().from("grupo").delete().eq("id", grupo.id);
    throw e;
  }
  return grupo.id as string;
}

export type Situacao = "aprovado" | "pendente";

/**
 * Entrada de uma pessoa no grupo, conforme a regra do grupo:
 * - aberto: entra direto;
 * - fechado: fica pendente até a organização aprovar.
 * aprovar = true (ação da organização) entra direto em qualquer grupo.
 */
export async function entrarNoGrupo(grupoId: string, pessoaId: string, papel: "fixo" | "avulso", aprovar = false): Promise<Situacao> {
  const { data: grupo, error: eG } = await db().from("grupo").select("acesso").eq("id", grupoId).single();
  if (eG) throw eG;
  const direto = aprovar || grupo.acesso === "aberto";
  const { data: existente, error } = await db()
    .from("membro").select("papel, ativo, situacao").eq("grupo_id", grupoId).eq("pessoa_id", pessoaId).maybeSingle();
  if (error) throw error;
  const agora = new Date().toISOString();
  if (existente) {
    if (existente.ativo && existente.situacao === "aprovado") return "aprovado";
    if (existente.situacao === "pendente" && !direto) return "pendente";
    const { error: e2 } = await db().from("membro").update(
      direto
        ? { ativo: true, situacao: "aprovado", decidido_em: aprovar ? agora : null }
        : { ativo: false, situacao: "pendente", solicitado_em: agora, decidido_em: null, decidido_por_pessoa_id: null },
    ).eq("grupo_id", grupoId).eq("pessoa_id", pessoaId);
    if (e2) throw e2;
    return direto ? "aprovado" : "pendente";
  }
  const { error: e3 } = await db().from("membro").insert({
    grupo_id: grupoId, pessoa_id: pessoaId, papel, joga: true,
    ativo: direto, situacao: direto ? "aprovado" : "pendente", solicitado_em: direto ? null : agora,
  });
  if (e3) throw e3;
  return direto ? "aprovado" : "pendente";
}

// Pedidos de entrada aguardando a organização.
export async function pedidosPendentes(grupoId: string) {
  const { data, error } = await db()
    .from("membro").select("papel, solicitado_em, pessoa:pessoa_id(id,nome,celular)")
    .eq("grupo_id", grupoId).eq("situacao", "pendente").order("solicitado_em");
  if (error) throw error;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (data ?? []).map((m: any) => ({ pessoaId: m.pessoa.id as string, nome: m.pessoa.nome as string, celular: m.pessoa.celular as string | null, papel: m.papel as "fixo" | "avulso", solicitadoEm: m.solicitado_em as string }));
}

// Grupos em que a pessoa pediu para entrar e ainda aguarda.
export async function pedidosDaPessoa(pessoaId: string) {
  const { data, error } = await db()
    .from("membro").select("grupo:grupo_id(id,nome)").eq("pessoa_id", pessoaId).eq("situacao", "pendente");
  if (error) throw error;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (data ?? []).map((m: any) => ({ id: m.grupo.id as string, nome: m.grupo.nome as string }));
}

// Membros aprovados e ativos, para a aba Pessoas.
export async function membrosDoGrupo(grupoId: string) {
  const { data, error } = await db()
    .from("membro").select("papel, joga, pessoa:pessoa_id(id,nome)")
    .eq("grupo_id", grupoId).eq("ativo", true).eq("situacao", "aprovado");
  if (error) throw error;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (data ?? []).map((m: any) => ({ pessoaId: m.pessoa.id as string, nome: m.pessoa.nome as string, papel: m.papel as "organizacao" | "fixo" | "avulso", joga: m.joga as boolean }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR", { numeric: true }));
}

export async function contarPedidos(grupoIds: string[]) {
  const mapa = new Map<string, number>();
  if (!grupoIds.length) return mapa;
  const { data, error } = await db().from("membro").select("grupo_id").in("grupo_id", grupoIds).eq("situacao", "pendente");
  if (error) throw error;
  for (const m of data ?? []) mapa.set(m.grupo_id, (mapa.get(m.grupo_id) ?? 0) + 1);
  return mapa;
}
