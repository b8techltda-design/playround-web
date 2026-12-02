import "server-only";
import { gruposDaPessoa } from "./grupos";
import { garantirEncontros, proximoEncontro } from "./encontros";

// Próximo jogo de cada grupo do jogador (só leitura nesta etapa).
export async function proximosJogos(pessoaId: string) {
  const grupos = await gruposDaPessoa(pessoaId);
  return Promise.all(
    grupos.map(async ({ grupo, papel }) => {
      await garantirEncontros(grupo.id);
      return { grupo: { id: grupo.id, nome: grupo.nome }, papel, encontro: await proximoEncontro(grupo.id) };
    }),
  );
}
