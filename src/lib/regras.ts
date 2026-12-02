import "server-only";
import { db } from "./supabase/admin";
import { combinarRegras, type RegrasEfetivas } from "./regras-core";

export type { RegrasEfetivas, RegraEfetiva, Origem } from "./regras-core";
export { descrever } from "./regras-core";

type EncontroRef = string | { id: string };

/**
 * Única porta de leitura das regras no app.
 * Junta: regra oficial da modalidade -> personalização do grupo -> ajuste do encontro,
 * devolvendo para cada valor de onde ele veio (oficial, grupo ou encontro).
 */
export async function regrasEfetivas(encontro: EncontroRef): Promise<RegrasEfetivas> {
  const id = typeof encontro === "string" ? encontro : encontro.id;
  const { data, error } = await db()
    .from("encontro")
    .select("regras_do_encontro, grupo:grupo_id(regras_personalizadas, modalidade:modalidade_id(regras_oficiais))")
    .eq("id", id)
    .single();
  if (error || !data) throw new Error("Encontro não encontrado");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const g = data.grupo as any;
  return combinarRegras(g?.modalidade?.regras_oficiais, g?.regras_personalizadas, data.regras_do_encontro);
}
