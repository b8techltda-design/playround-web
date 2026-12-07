import "server-only";
import { db } from "./supabase/admin";
import { consultarCep, type Endereco } from "./cep";
import { hojeBrasilia, somarDias } from "./datas";
import { prazoAberto } from "./resposta";
import { vagasDoEncontro, vagasFixasDoGrupo } from "./vagas";
import { faixaHorario, nomeDia } from "./datas";
import { regrasEfetivas } from "./regras";

export type VagaPublica = {
  grupoId: string;
  token: string;
  grupo: string;
  modalidade: string;
  data: string;
  horaInicio: string;
  horaFim: string;
  quadra: string;
  bairro: string | null;
  cidade: string;
  restantes: number;
  valorCentavos: number;
  mesmoBairro: boolean;
};

export type GrupoPublico = {
  grupoId: string;
  convite: string;
  grupo: string;
  modalidade: string;
  quadra: string;
  bairro: string | null;
  cidade: string;
  quando: string | null; // "Toda quarta, 20h às 22h"
  restantes: number;
  estimativaMensalCentavos: number | null; // valor da quadra ÷ (quem divide + você)
  mesmoBairro: boolean;
};

const DIAS_A_FRENTE = 14;
const norm = (t: string | null | undefined) => (t ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

/**
 * Busca pública: jogos dos próximos 14 dias, de grupos ABERTOS, em quadras da
 * mesma cidade do CEP, que ainda têm vaga para avulso e aceitam resposta.
 * Mesmo bairro primeiro. O CEP de quem busca não é guardado.
 */
export type Regiao = { cidade: string; uf: string; bairro: string; ibge: string | null };

export async function buscarVagas(cep: string): Promise<{ endereco: Endereco | null; vagas: VagaPublica[]; grupos: GrupoPublico[] }> {
  const endereco = await consultarCep(cep);
  if (!endereco) return { endereco: null, vagas: [], grupos: [] };
  const r = await buscarNaRegiao({ cidade: endereco.cidade, uf: endereco.uf, bairro: endereco.bairro, ibge: endereco.ibge || null });
  return { endereco, ...r };
}

// Busca por região (cidade + bairro). Usada pelo CEP e pela localização do aparelho.
export async function buscarNaRegiao(endereco: Regiao): Promise<{ vagas: VagaPublica[]; grupos: GrupoPublico[] }> {

  let q = db().from("local")
    .select("id, nome, bairro, cidade, uf, valor_mensal_centavos, grupo:grupo_id!inner(id, nome, acesso, token_convite, regras_personalizadas, modalidade:modalidade_id(nome))")
    .eq("grupo.acesso", "aberto");
  q = endereco.ibge ? q.eq("ibge", endereco.ibge) : q.eq("cidade", endereco.cidade).eq("uf", endereco.uf);
  const { data: locais, error } = await q;
  if (error) throw error;
  if (!locais?.length) return { vagas: [], grupos: [] };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const porLocal = new Map((locais as any[]).map((l) => [l.id as string, l]));
  const hoje = hojeBrasilia().data;
  const { data: encs, error: e2 } = await db()
    .from("encontro").select("id, grupo_id, local_id, data, hora_inicio, hora_fim, status, token_link")
    .in("local_id", [...porLocal.keys()]).in("status", ["agendado", "aberto"])
    .gte("data", hoje).lte("data", somarDias(hoje, DIAS_A_FRENTE - 1))
    .order("data").order("hora_inicio").limit(40);
  if (e2) throw e2;

  const vagas: VagaPublica[] = [];
  for (const e of encs ?? []) {
    if (!(await prazoAberto(e))) continue;
    const v = await vagasDoEncontro(e);
    if (v.limite === null || !v.restantes) continue; // só jogos com vagas definidas e sobrando
    const regras = await regrasEfetivas(e);
    const l = porLocal.get(e.local_id!);
    vagas.push({
      grupoId: l.grupo.id, token: e.token_link, grupo: l.grupo.nome, modalidade: l.grupo.modalidade?.nome ?? "",
      data: e.data, horaInicio: e.hora_inicio, horaFim: e.hora_fim,
      quadra: l.nome, bairro: l.bairro, cidade: `${l.cidade}/${l.uf}`,
      restantes: v.restantes, valorCentavos: Number(regras.valor_avulso_centavos?.valor ?? 0) || 0,
      mesmoBairro: !!endereco.bairro && norm(l.bairro) === norm(endereco.bairro),
    });
  }
  vagas.sort((a, b) => Number(b.mesmoBairro) - Number(a.mesmoBairro) || a.data.localeCompare(b.data) || a.horaInicio.localeCompare(b.horaInicio));

  // Grupos abertos com vaga para novos fixos (regra "limite_fixos").
  const grupos: GrupoPublico[] = [];
  const vistos = new Set<string>();
  for (const l of porLocal.values()) {
    if (vistos.has(l.grupo.id)) continue;
    vistos.add(l.grupo.id);
    const fixas = await vagasFixasDoGrupo(l.grupo.id, l.grupo.regras_personalizadas ?? {});
    if (fixas.limite === null || !fixas.restantes) continue;
    const { data: ag } = await db().from("agenda").select("dia_semana, hora_inicio, hora_fim, vigencia_fim")
      .eq("grupo_id", l.grupo.id).or(`vigencia_fim.is.null,vigencia_fim.gt.${hoje}`).order("dia_semana").limit(1);
    const a = ag?.[0];
    grupos.push({
      grupoId: l.grupo.id, convite: l.grupo.token_convite, grupo: l.grupo.nome, modalidade: l.grupo.modalidade?.nome ?? "",
      quadra: l.nome, bairro: l.bairro, cidade: `${l.cidade}/${l.uf}`,
      quando: a ? `Toda ${nomeDia(a.dia_semana).toLowerCase()}, ${faixaHorario(a.hora_inicio, a.hora_fim)}` : null,
      restantes: fixas.restantes,
      estimativaMensalCentavos: l.valor_mensal_centavos ? Math.ceil(l.valor_mensal_centavos / (fixas.ocupadas + 1)) : null,
      mesmoBairro: !!endereco.bairro && norm(l.bairro) === norm(endereco.bairro),
    });
  }
  grupos.sort((a, b) => Number(b.mesmoBairro) - Number(a.mesmoBairro) || a.grupo.localeCompare(b.grupo));
  return { vagas, grupos };
}
