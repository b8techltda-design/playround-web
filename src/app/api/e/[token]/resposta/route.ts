import { NextResponse } from "next/server";
import { corpoJson, erro, rota } from "@/lib/api";
import { encontroPorToken } from "@/lib/encontros";
import { entrarNoGrupo } from "@/lib/grupos";
import { pessoaDaSessao } from "@/lib/sessao";
import { ErroPresenca, guardarPedidoDeVaga, prazoAberto, registrarPresenca } from "@/lib/resposta";
import { db } from "@/lib/supabase/admin";
import { vagasDoEncontro } from "@/lib/vagas";

// O jogador responde "vou" ou "não vou" pelo link do jogo, até o prazo da regra do grupo.
// Quem ainda não é do grupo entra como avulso.
export const POST = rota(async (req: Request, ctx: { params: Promise<{ token: string }> }) => {
  const { token } = await ctx.params;
  const enc = await encontroPorToken(token);
  if (!enc) return erro(404, "Jogo não encontrado.");
  const pessoaId = await pessoaDaSessao();
  if (!pessoaId) return erro(401, "Informe seu nome e celular para responder.");
  const r = (await corpoJson(req)).resposta;
  if (r !== "vou" && r !== "nao_vou") return erro(400, "Responda vou ou não vou.");
  if (!(await prazoAberto(enc))) {
    return erro(409, enc.status === "cancelado" ? "Este jogo foi cancelado." : "O prazo para responder terminou. Fale com a organização.");
  }
  const { data: membro, error } = await db().from("membro").select("papel, ativo, situacao").eq("grupo_id", enc.grupo.id).eq("pessoa_id", pessoaId).maybeSingle();
  if (error) throw error;
  const aprovado = !!membro?.ativo && membro.situacao === "aprovado";

  // Vagas para avulsos: quem entra como avulso só confirma se ainda houver vaga.
  const seraAvulso = !aprovado || membro?.papel === "avulso";
  if (r === "vou" && seraAvulso) {
    const { data: atual } = await db().from("presenca").select("resposta").eq("encontro_id", enc.id).eq("pessoa_id", pessoaId).maybeSingle();
    if (atual?.resposta !== "vou") {
      const vagas = await vagasDoEncontro({ id: enc.id, grupo_id: enc.grupo.id });
      if (vagas.restantes === 0) return erro(409, "As vagas para avulsos deste jogo acabaram.");
    }
  }
  if (!aprovado) {
    // Quem não é do grupo e não vai: nada a registrar.
    if (r === "nao_vou" && membro?.situacao !== "pendente") return NextResponse.json({ ok: true, resposta: r });
    // Grupo aberto entra direto; grupo fechado vira pedido para a organização aprovar.
    const situacao = membro?.situacao === "pendente" ? "pendente" : await entrarNoGrupo(enc.grupo.id, pessoaId, "avulso");
    if (situacao === "pendente") {
      await guardarPedidoDeVaga(enc.id, pessoaId, r);
      return NextResponse.json({ ok: true, resposta: r, pendente: true });
    }
  }
  try {
    return NextResponse.json({ ok: true, ...(await registrarPresenca(enc, pessoaId, { resposta: r })) });
  } catch (e) {
    if (e instanceof ErroPresenca) return erro(e.status, e.message);
    throw e;
  }
});
