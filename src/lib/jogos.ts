import "server-only";
import { gruposDaPessoa } from "./grupos";
import { garantirEncontros, proximoEncontro } from "./encontros";
import { prazoAberto } from "./resposta";
import { db } from "./supabase/admin";

// Próximo jogo de cada grupo do jogador (só leitura nesta etapa).
export async function proximosJogos(pessoaId: string) {
  const grupos = await gruposDaPessoa(pessoaId);
  return Promise.all(
    grupos.map(async ({ grupo, papel }) => {
      await garantirEncontros(grupo.id);
      const encontro = await proximoEncontro(grupo.id);
      let resposta: "vou" | "nao_vou" | "sem_resposta" = "sem_resposta";
      let aberto = false;
      let confirmados = 0;
      if (encontro) {
        const [{ data: minha }, prazo, { count }] = await Promise.all([
          db().from("presenca").select("resposta").eq("encontro_id", encontro.id).eq("pessoa_id", pessoaId).maybeSingle(),
          prazoAberto(encontro),
          db().from("presenca").select("pessoa_id", { count: "exact", head: true }).eq("encontro_id", encontro.id).eq("resposta", "vou"),
        ]);
        resposta = (minha?.resposta ?? "sem_resposta") as typeof resposta;
        aberto = prazo;
        confirmados = count ?? 0;
      }
      return { grupo: { id: grupo.id, nome: grupo.nome }, papel, encontro, resposta, prazoAberto: aberto, confirmados };
    }),
  );
}
