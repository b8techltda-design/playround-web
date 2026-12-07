import "server-only";
import { db } from "./supabase/admin";
import { regrasEfetivas } from "./regras";
import { hojeBrasilia } from "./datas";

export type Resposta = "vou" | "nao_vou" | "sem_resposta";
export const RESPOSTAS: Resposta[] = ["vou", "nao_vou", "sem_resposta"];

export class ErroPresenca extends Error {
  constructor(public status: number, mensagem: string) {
    super(mensagem);
  }
}

type EncontroBase = { id: string; grupo_id: string; data: string; hora_inicio: string; status: string };

// Prazo para o jogador responder, conforme a regra efetiva "confirmacao_ate".
// Hoje a única opção é "inicio_do_encontro": dá para responder até o horário de início.
export async function prazoAberto(enc: EncontroBase): Promise<boolean> {
  if (enc.status === "cancelado" || enc.status === "encerrado") return false;
  const regras = await regrasEfetivas(enc);
  const limite = regras.confirmacao_ate?.valor ?? "inicio_do_encontro";
  const agora = hojeBrasilia();
  if (limite === "inicio_do_encontro") {
    if (agora.data !== enc.data) return agora.data < enc.data;
    return agora.hora < enc.hora_inicio.slice(0, 5);
  }
  return agora.data <= enc.data;
}

/**
 * Única regra de resposta e chegada, usada pela organização e pelo jogador.
 * - Marcar chegada conta como "vou".
 * - Avulso que vai fica com pagamento pendente no valor definido pela organização
 *   (já pago continua pago).
 */
export async function registrarPresenca(
  enc: EncontroBase,
  pessoaId: string,
  mudanca: { resposta?: Resposta; chegou?: boolean },
) {
  if (enc.status === "cancelado" || enc.status === "encerrado") throw new ErroPresenca(409, "Este jogo não aceita mais alterações.");

  const { data: membro, error: eM } = await db()
    .from("membro").select("papel, ativo, situacao").eq("grupo_id", enc.grupo_id).eq("pessoa_id", pessoaId).maybeSingle();
  if (eM) throw eM;
  if (!membro || !membro.ativo || membro.situacao !== "aprovado") throw new ErroPresenca(404, "Esta pessoa não é do grupo.");

  const { data: atual, error: eP } = await db()
    .from("presenca").select("resposta, chegou, pagamento, valor_centavos").eq("encontro_id", enc.id).eq("pessoa_id", pessoaId).maybeSingle();
  if (eP) throw eP;

  let resposta: Resposta = mudanca.resposta ?? (atual?.resposta as Resposta) ?? "sem_resposta";
  let chegou = mudanca.chegou ?? atual?.chegou ?? false;
  if (mudanca.chegou === true && resposta !== "vou") resposta = "vou";
  if (mudanca.resposta && mudanca.resposta !== "vou") chegou = false;

  const tipo = membro.papel === "avulso" ? "avulso" : "fixo";
  let pagamento = atual?.pagamento ?? "isento";
  let valor = atual?.valor_centavos ?? 0;
  if (tipo === "avulso" && pagamento !== "pago") {
    if (resposta === "vou") {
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
      encontro_id: enc.id,
      pessoa_id: pessoaId,
      tipo,
      resposta,
      respondido_em: resposta !== atual?.resposta ? (resposta === "sem_resposta" ? null : new Date().toISOString()) : undefined,
      chegou,
      pagamento,
      valor_centavos: valor,
    },
    { onConflict: "encontro_id,pessoa_id" },
  );
  if (error) throw error;
  return { resposta, chegou, pagamento, valorCentavos: valor, tipo };
}

// Pedido de quem ainda aguarda aprovação: guarda o "vou" sem valor; só conta
// nas listas depois que a organização aprovar a entrada.
export async function guardarPedidoDeVaga(encontroId: string, pessoaId: string, resposta: "vou" | "nao_vou") {
  const { error } = await db().from("presenca").upsert({
    encontro_id: encontroId, pessoa_id: pessoaId, tipo: "avulso", resposta,
    respondido_em: new Date().toISOString(), pagamento: "isento", valor_centavos: 0, chegou: false,
  }, { onConflict: "encontro_id,pessoa_id" });
  if (error) throw error;
}
