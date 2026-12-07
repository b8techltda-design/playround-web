import { NextResponse } from "next/server";
import { corpoJson, erro, rota, texto } from "@/lib/api";
import { exigirOrganizacao } from "@/lib/organizacao";
import { encontroPorId } from "@/lib/encontros";
import { db } from "@/lib/supabase/admin";
import { regrasEfetivas } from "@/lib/regras";

const RESPOSTAS = ["vou", "nao_vou", "sem_resposta"] as const;
type Resposta = (typeof RESPOSTAS)[number];

// A organização marca a resposta (antes do jogo) e a chegada (na quadra).
// Marcar chegada de quem não tinha confirmado conta como confirmado.
export const POST = rota(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const enc = await encontroPorId(id);
  if (!enc) return erro(404, "Encontro não encontrado.");
  await exigirOrganizacao(enc.grupo_id);
  if (enc.status === "cancelado" || enc.status === "encerrado") return erro(409, "Este jogo não aceita mais alterações.");

  const c = await corpoJson(req);
  const pessoaId = texto(c.pessoaId, 40);
  const resposta = RESPOSTAS.includes(c.resposta as Resposta) ? (c.resposta as Resposta) : undefined;
  const chegou = typeof c.chegou === "boolean" ? c.chegou : undefined;
  if (!pessoaId || (resposta === undefined && chegou === undefined)) return erro(400, "Nada para alterar.");

  const { data: membro, error: eM } = await db()
    .from("membro").select("papel").eq("grupo_id", enc.grupo_id).eq("pessoa_id", pessoaId).maybeSingle();
  if (eM) throw eM;
  if (!membro) return erro(404, "Esta pessoa não é do grupo.");

  const { data: atual, error: eP } = await db()
    .from("presenca").select("resposta, chegou, pagamento, valor_centavos").eq("encontro_id", id).eq("pessoa_id", pessoaId).maybeSingle();
  if (eP) throw eP;

  let novaResposta: Resposta = resposta ?? (atual?.resposta as Resposta) ?? "sem_resposta";
  let novoChegou = chegou ?? atual?.chegou ?? false;
  if (chegou === true && novaResposta !== "vou") novaResposta = "vou";
  if (resposta && resposta !== "vou") novoChegou = false;

  // Avulso: quem vai fica com o pagamento pendente no valor definido pela organização.
  const tipo = membro.papel === "avulso" ? "avulso" : "fixo";
  let pagamento = atual?.pagamento ?? "isento";
  let valor = atual?.valor_centavos ?? 0;
  if (tipo === "avulso" && pagamento !== "pago") {
    if (novaResposta === "vou") {
      const regras = await regrasEfetivas(enc);
      valor = Number(regras.valor_avulso_centavos?.valor ?? 0) || 0;
      pagamento = valor > 0 ? "pendente" : "isento";
    } else {
      pagamento = "isento";
      valor = 0;
    }
  }

  const { error } = await db().from("presenca").upsert(
    {
      encontro_id: id,
      pessoa_id: pessoaId,
      tipo,
      resposta: novaResposta,
      respondido_em: novaResposta !== atual?.resposta ? (novaResposta === "sem_resposta" ? null : new Date().toISOString()) : undefined,
      chegou: novoChegou,
      pagamento,
      valor_centavos: valor,
    },
    { onConflict: "encontro_id,pessoa_id" },
  );
  if (error) throw error;
  return NextResponse.json({ ok: true, resposta: novaResposta, chegou: novoChegou });
});
