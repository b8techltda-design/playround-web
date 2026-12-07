import "server-only";
import { erro } from "./api";
import { ErroJogo } from "./jogo";

// Converte erros de regra do jogo em resposta HTTP.
export async function comJogo(fn: () => Promise<Response>) {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof ErroJogo) return erro(e.status, e.message);
    throw e;
  }
}
