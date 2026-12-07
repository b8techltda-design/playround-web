import { NextResponse } from "next/server";
import { corpoJson, erro, rota, texto } from "@/lib/api";
import { exigirOrganizacao } from "@/lib/organizacao";
import { encontroPorId } from "@/lib/encontros";
import { entrarNoGrupo } from "@/lib/grupos";
import { normalizarCelular } from "@/lib/celular";
import { regrasEfetivas } from "@/lib/regras";
import { db } from "@/lib/supabase/admin";

// Adiciona na hora um avulso que não está no grupo (só o nome; celular opcional)
// e já o coloca como confirmado neste jogo, com o pagamento pendente.
export const POST = rota(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const enc = await encontroPorId(id);
  if (!enc) return erro(404, "Encontro não encontrado.");
  await exigirOrganizacao(enc.grupo_id);
  if (enc.status === "cancelado" || enc.status === "encerrado") return erro(409, "Este jogo não aceita mais alterações.");
  const c = await corpoJson(req);
  const nome = texto(c.nome, 80);
  const celTexto = texto(c.celular, 30);
  const celular = celTexto ? normalizarCelular(celTexto) : null;
  if (!nome) return erro(400, "Informe o nome do avulso.");
  if (celTexto && !celular) return erro(400, "Celular inválido. Deixe em branco se não souber.");

  let pessoaId: string | null = null;
  if (celular) {
    const { data } = await db().from("pessoa").select("id").eq("celular", celular).maybeSingle();
    pessoaId = data?.id ?? null;
  }
  if (!pessoaId) {
    const { data, error } = await db().from("pessoa").insert({ nome, celular }).select("id").single();
    if (error) throw error;
    pessoaId = data.id;
  }
  const { data: membro } = await db().from("membro").select("papel").eq("grupo_id", enc.grupo_id).eq("pessoa_id", pessoaId).maybeSingle();
  // Adicionado pela organização: entra aprovado, mesmo em grupo fechado.
  await entrarNoGrupo(enc.grupo_id, pessoaId!, membro?.papel === "fixo" ? "fixo" : "avulso", true);
  const tipo = membro && membro.papel !== "avulso" ? "fixo" : "avulso";
  const valor = tipo === "avulso" ? Number((await regrasEfetivas(enc)).valor_avulso_centavos?.valor ?? 0) || 0 : 0;
  const { error } = await db().from("presenca").upsert({
    encontro_id: id, pessoa_id: pessoaId, tipo, resposta: "vou", respondido_em: new Date().toISOString(),
    pagamento: valor > 0 ? "pendente" : "isento", valor_centavos: valor,
  }, { onConflict: "encontro_id,pessoa_id" });
  if (error) throw error;
  return NextResponse.json({ ok: true, pessoaId });
});
