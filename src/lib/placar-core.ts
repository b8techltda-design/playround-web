// Regras do placar e da fila, sem banco (testáveis isoladamente).
// Todos os números vêm da regra efetiva (oficial -> grupo -> jogo).

export type RegrasPlacar = {
  pontosPorSet: number;
  pontosSetDecisivo: number;
  diferencaMinima: number;
  melhorDeSets: number;
  trocaACada: number;
  trocaACadaDecisivo: number;
};

export function regrasDoPlacar(r: Record<string, { valor: unknown } | undefined>): RegrasPlacar {
  const n = (k: string, padrao: number) => {
    const v = Number(r[k]?.valor);
    return Number.isFinite(v) && v > 0 ? v : padrao;
  };
  return {
    pontosPorSet: n("pontos_por_set", 21),
    pontosSetDecisivo: n("pontos_set_decisivo", n("pontos_por_set", 21)),
    diferencaMinima: n("diferenca_minima", 2),
    melhorDeSets: n("melhor_de_sets", 1),
    trocaACada: n("troca_de_lado_a_cada", 0),
    trocaACadaDecisivo: n("troca_de_lado_set_decisivo", n("troca_de_lado_a_cada", 0)),
  };
}

export type Ponto = { time: "a" | "b" };

export type EstadoPlacar = {
  sets: { a: number; b: number; vencedor: "a" | "b" }[];
  setAtual: number; // 1, 2, 3...
  a: number;
  b: number;
  alvo: number; // pontos para fechar o set atual
  decisivo: boolean;
  setsA: number;
  setsB: number;
  trocarDeLado: boolean; // acabou de atingir a marca de troca de lado
  encerrada: boolean;
  vencedor: "a" | "b" | null;
};

export function calcularPlacar(pontos: Ponto[], r: RegrasPlacar): EstadoPlacar {
  const precisa = Math.floor(r.melhorDeSets / 2) + 1;
  const sets: EstadoPlacar["sets"] = [];
  let a = 0, b = 0, setsA = 0, setsB = 0, ultimoTroca = false;
  let vencedor: "a" | "b" | null = null;
  const decisivoDe = (n: number) => r.melhorDeSets > 1 && n === r.melhorDeSets;
  for (const p of pontos) {
    if (vencedor) break;
    if (p.time === "a") a++; else b++;
    const n = sets.length + 1;
    const alvo = decisivoDe(n) ? r.pontosSetDecisivo : r.pontosPorSet;
    const marca = decisivoDe(n) ? r.trocaACadaDecisivo : r.trocaACada;
    ultimoTroca = marca > 0 && (a + b) % marca === 0;
    if ((a >= alvo || b >= alvo) && Math.abs(a - b) >= r.diferencaMinima) {
      const v = a > b ? "a" : "b";
      sets.push({ a, b, vencedor: v });
      if (v === "a") setsA++; else setsB++;
      a = 0; b = 0; ultimoTroca = false;
      if (setsA >= precisa) vencedor = "a";
      if (setsB >= precisa) vencedor = "b";
    }
  }
  const setAtual = sets.length + (vencedor ? 0 : 1);
  const decisivo = decisivoDe(vencedor ? sets.length : setAtual);
  return {
    sets, setAtual, a, b, alvo: decisivo ? r.pontosSetDecisivo : r.pontosPorSet, decisivo,
    setsA, setsB, trocarDeLado: ultimoTroca, encerrada: vencedor !== null, vencedor,
  };
}

// ---------------- Fila de times ----------------

export type PartidaHistorico = { ordem: number; timeA: string; timeB: string; vencedor: string | null };

/**
 * Próxima partida pela regra do grupo:
 * - com 2 times: tempo corrido, sempre os mesmos dois;
 * - com mais times: o vencedor fica (até o limite de partidas seguidas) e entra
 *   quem está há mais tempo sem jogar; empate pela ordem dos times (A, B, C...).
 */
export function proximaPartida(times: string[], historico: PartidaHistorico[], limiteSeguidas: number): [string, string] | null {
  if (times.length < 2) return null;
  if (times.length === 2) return [times[0], times[1]];
  const ordenado = [...historico].sort((x, y) => x.ordem - y.ordem);
  if (!ordenado.length) return [times[0], times[1]];

  const ultimaVez = new Map<string, number>();
  for (const p of ordenado) { ultimaVez.set(p.timeA, p.ordem); ultimaVez.set(p.timeB, p.ordem); }
  const esperaMaisTempo = (excluir: string[]) =>
    times.filter((t) => !excluir.includes(t))
      .sort((x, y) => (ultimaVez.get(x) ?? -1) - (ultimaVez.get(y) ?? -1) || times.indexOf(x) - times.indexOf(y));

  const ultima = ordenado[ordenado.length - 1];
  const vencedor = ultima.vencedor;
  if (!vencedor) return [ultima.timeA, ultima.timeB];

  // quantas partidas seguidas o vencedor já jogou
  let seguidas = 0;
  for (let i = ordenado.length - 1; i >= 0; i--) {
    const p = ordenado[i];
    if (p.timeA === vencedor || p.timeB === vencedor) seguidas++; else break;
  }
  if (seguidas >= limiteSeguidas) {
    const fila = esperaMaisTempo([ultima.timeA, ultima.timeB]);
    if (fila.length >= 2) return [fila[0], fila[1]];
    // só um time esperando: ele enfrenta o perdedor da última
    const perdedor = vencedor === ultima.timeA ? ultima.timeB : ultima.timeA;
    return [fila[0], perdedor];
  }
  const desafiante = esperaMaisTempo([ultima.timeA, ultima.timeB])[0];
  return [vencedor, desafiante];
}

// ---------------- Sorteio ----------------

/**
 * Divide os presentes em times. Número de times = presentes ÷ jogadores por time
 * (arredondado para baixo, mínimo 2). Com "times menores", a sobra é distribuída
 * e ninguém fica de fora; sem a regra, a sobra também é distribuída (nunca deixamos
 * alguém sem jogar). Embaralhamento Fisher–Yates com a fonte aleatória informada.
 */
export function sortearTimes<T>(presentes: T[], porTime: number, maxTimes: number, aleatorio: () => number = Math.random): T[][] {
  const lista = [...presentes];
  for (let i = lista.length - 1; i > 0; i--) {
    const j = Math.floor(aleatorio() * (i + 1));
    [lista[i], lista[j]] = [lista[j], lista[i]];
  }
  const qtd = Math.max(2, Math.min(maxTimes, Math.floor(lista.length / Math.max(1, porTime)) || 2));
  const times: T[][] = Array.from({ length: qtd }, () => []);
  lista.forEach((p, i) => times[i % qtd].push(p));
  return times;
}
