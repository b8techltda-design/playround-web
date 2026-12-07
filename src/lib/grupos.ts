import "server-only";
import { db } from "./supabase/admin";
import { garantirEncontros } from "./encontros";
import { diaDaSemana, hojeBrasilia, somarDias } from "./datas";

export type Grupo = { id: string; nome: string; homologacao: boolean; token_convite: string; modalidade: { nome: string } | null };

export async function gruposDaPessoa(pessoaId: string, papel?: "organizacao") {
  let q = db()
    .from("membro")
    .select("papel, grupo:grupo_id(id,nome,homologacao,token_convite,modalidade:modalidade_id(nome))")
    .eq("pessoa_id", pessoaId)
    .eq("ativo", true);
  if (papel) q = q.eq("papel", papel);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []).map((m) => ({ papel: m.papel as string, grupo: m.grupo as unknown as Grupo }));
}

export async function grupoPorId(id: string) {
  const { data, error } = await db()
    .from("grupo")
    .select("id,nome,homologacao,token_convite,modalidade:modalidade_id(nome)")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data as unknown as Grupo | null;
}

export async function grupoPorConvite(token: string) {
  if (!/^[a-f0-9]{64}$/.test(token)) return null;
  const { data, error } = await db()
    .from("grupo")
    .select("id,nome,homologacao,token_convite,modalidade:modalidade_id(nome)")
    .eq("token_convite", token)
    .maybeSingle();
  if (error) throw error;
  return data as unknown as Grupo | null;
}

export async function modalidades() {
  const { data } = await db().from("modalidade").select("id,nome").order("nome");
  return data ?? [];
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
};

export async function criarGrupo(organizadorId: string, g: NovoGrupo) {
  const { data: grupo, error } = await db()
    .from("grupo").insert({ nome: g.nome, modalidade_id: g.modalidadeId }).select("id").single();
  if (error) throw error;
  try {
    const { error: eM } = await db().from("membro").insert({
      grupo_id: grupo.id, pessoa_id: organizadorId, papel: "organizacao", joga: g.joga,
    });
    if (eM) throw eM;
    const { data: local, error: eL } = await db()
      .from("local").insert({ grupo_id: grupo.id, nome: g.quadra, endereco: g.endereco || null }).select("id").single();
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

export async function entrarNoGrupo(grupoId: string, pessoaId: string, papel: "fixo" | "avulso") {
  const { data: existente } = await db()
    .from("membro").select("papel").eq("grupo_id", grupoId).eq("pessoa_id", pessoaId).maybeSingle();
  if (existente) {
    await db().from("membro").update({ ativo: true }).eq("grupo_id", grupoId).eq("pessoa_id", pessoaId);
    return;
  }
  const { error } = await db().from("membro").insert({ grupo_id: grupoId, pessoa_id: pessoaId, papel, joga: true });
  if (error) throw error;
}
