import { NextResponse } from "next/server";
import { corpoJson, erro, rota } from "@/lib/api";
import { exigirOrganizacao } from "@/lib/organizacao";
import { lerReais } from "@/lib/dinheiro";
import { db } from "@/lib/supabase/admin";
import { consultarCep, limparCep } from "@/lib/cep";

// Valores definidos pela organização: valor do avulso (personalização do grupo)
// e valor mensal de cada quadra.
export const PATCH = rota(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  await exigirOrganizacao(id);
  const c = await corpoJson(req);

  if (c.acesso !== undefined) {
    if (c.acesso !== "aberto" && c.acesso !== "fechado") return erro(400, "Regra de entrada inválida.");
    const { error } = await db().from("grupo").update({ acesso: c.acesso }).eq("id", id);
    if (error) throw error;
  }

  if (c.valorAvulso !== undefined || c.vagasAvulsas !== undefined || c.limiteFixos !== undefined || c.jogadoresPorJogo !== undefined || c.jogadoresPorTime !== undefined) {
    const { data: g, error } = await db().from("grupo").select("regras_personalizadas").eq("id", id).single();
    if (error) throw error;
    const regras: Record<string, unknown> = { ...(g.regras_personalizadas ?? {}) };
    if (c.valorAvulso !== undefined) {
      const v = lerReais(c.valorAvulso);
      if (v === null) return erro(400, "Valor do avulso inválido.");
      regras.valor_avulso_centavos = v;
    }
    if (c.vagasAvulsas !== undefined) {
      if (c.vagasAvulsas === "" || c.vagasAvulsas === null) delete regras.vagas_avulsas;
      else {
        const n = Number(c.vagasAvulsas);
        if (!Number.isInteger(n) || n < 0 || n > 100) return erro(400, "Vagas para avulsos: use um número de 0 a 100, ou deixe em branco para sem limite.");
        regras.vagas_avulsas = n;
      }
    }
    if (c.jogadoresPorTime !== undefined) {
      if (c.jogadoresPorTime === "" || c.jogadoresPorTime === null) delete regras.jogadores_por_time;
      else {
        const n = Number(c.jogadoresPorTime);
        if (!Number.isInteger(n) || n < 1 || n > 30) return erro(400, "Jogadores por time: use um número de 1 a 30, ou deixe em branco para o padrão do esporte.");
        regras.jogadores_por_time = n;
      }
    }
    if (c.jogadoresPorJogo !== undefined) {
      if (c.jogadoresPorJogo === "" || c.jogadoresPorJogo === null) delete regras.jogadores_por_jogo;
      else {
        const n = Number(c.jogadoresPorJogo);
        if (!Number.isInteger(n) || n < 2 || n > 200) return erro(400, "Jogadores por jogo: use um número de 2 a 200, ou deixe em branco para sem limite.");
        regras.jogadores_por_jogo = n;
      }
      // O número de jogadores substitui o antigo limite separado de vagas para avulsos.
      delete regras.vagas_avulsas;
    }
    if (c.limiteFixos !== undefined) {
      if (c.limiteFixos === "" || c.limiteFixos === null) delete regras.limite_fixos;
      else {
        const n = Number(c.limiteFixos);
        if (!Number.isInteger(n) || n < 1 || n > 200) return erro(400, "Limite de fixos: use um número de 1 a 200, ou deixe em branco.");
        regras.limite_fixos = n;
      }
    }
    const { error: e2 } = await db().from("grupo").update({ regras_personalizadas: regras }).eq("id", id);
    if (e2) throw e2;
  }

  if (Array.isArray(c.quadras)) {
    for (const q of c.quadras as { id?: unknown; valorMensal?: unknown; cep?: unknown }[]) {
      if (typeof q?.id !== "string") continue;
      const mudanca: Record<string, unknown> = {};
      if (q.valorMensal !== undefined) {
        const vazio = q.valorMensal === "" || q.valorMensal === null;
        const v = vazio ? null : lerReais(q.valorMensal);
        if (!vazio && v === null) return erro(400, "Valor mensal da quadra inválido.");
        mudanca.valor_mensal_centavos = v;
      }
      if (q.cep !== undefined) {
        if (q.cep === "" || q.cep === null) Object.assign(mudanca, { cep: null, bairro: null, cidade: null, uf: null, ibge: null });
        else {
          if (!limparCep(q.cep)) return erro(400, "CEP da quadra inválido.");
          const end = await consultarCep(q.cep);
          if (!end) return erro(400, "CEP da quadra não encontrado. Confira o número.");
          Object.assign(mudanca, { cep: end.cep, bairro: end.bairro || null, cidade: end.cidade, uf: end.uf, ibge: end.ibge || null });
        }
      }
      if (!Object.keys(mudanca).length) continue;
      const { error } = await db().from("local").update(mudanca).eq("id", q.id).eq("grupo_id", id);
      if (error) throw error;
    }
  }
  return NextResponse.json({ ok: true });
});
