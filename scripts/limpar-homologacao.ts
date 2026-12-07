/**
 * limpar-homologacao
 *
 * Apaga todos os grupos com homologacao = true e tudo o que pertence a eles.
 * Jogadores que ficarem sem nenhum grupo são apagados junto, com seus consentimentos.
 * A organização (quem organizou um grupo ou entra pelo link mágico) é sempre preservada.
 * Nunca toca em grupos com homologacao = false.
 *
 * Uso:
 *   npm run limpar-homologacao                 # todos os grupos de homologação
 *   npm run limpar-homologacao -- --grupo=<id> # só um grupo de homologação
 *
 * Requer NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY (ex.: em .env.local).
 */
import { config } from "dotenv";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { createClient } from "@supabase/supabase-js";

config({ path: ".env.local", quiet: true });
config({ quiet: true });

const CONFIRMACAO = "APAGAR HOMOLOGACAO";

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
  if (!url || !chave) {
    console.error("Defina NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY.");
    process.exit(1);
  }
  const grupo = process.argv.find((a) => a.startsWith("--grupo="))?.split("=")[1] ?? null;
  const db = createClient(url, chave, { auth: { persistSession: false } });

  let consulta = db.from("grupo").select("id,nome").eq("homologacao", true);
  if (grupo) consulta = consulta.eq("id", grupo);
  const { data: grupos, error: eG } = await consulta;
  if (eG) throw eG;
  if (!grupos?.length) {
    console.log(grupo ? "Esse grupo não existe ou não é de homologação. Nada a fazer." : "Nenhum grupo de homologação. Nada a fazer.");
    return;
  }

  const { data: previa, error: eP } = await db.rpc("limpar_homologacao", { p_grupo: grupo, p_executar: false });
  if (eP) throw eP;

  console.log("\nGrupos de homologação que serão apagados:");
  for (const g of grupos) console.log(`  - ${g.nome} (${g.id})`);
  console.log("\nRegistros que serão removidos:");
  let total = 0;
  for (const [tabela, n] of Object.entries(previa as Record<string, number>)) {
    console.log(`  ${tabela.padEnd(20)} ${n}`);
    total += n;
  }
  console.log(`  ${"TOTAL".padEnd(20)} ${total}`);
  console.log("\nGrupos com homologacao = false não são tocados. A organização é sempre preservada.");

  const rl = createInterface({ input: stdin, output: stdout });
  const resposta = (await rl.question(`\nPara confirmar, digite "${CONFIRMACAO}": `)).trim();
  rl.close();
  if (resposta !== CONFIRMACAO) {
    console.log("Confirmação não confere. Nada foi apagado.");
    process.exit(1);
  }

  const { data: feito, error: eE } = await db.rpc("limpar_homologacao", { p_grupo: grupo, p_executar: true });
  if (eE) throw eE;
  console.log("\nLimpeza concluída:", feito);
}

main().catch((e) => {
  console.error("Falha na limpeza:", e?.message ?? e);
  process.exit(1);
});
