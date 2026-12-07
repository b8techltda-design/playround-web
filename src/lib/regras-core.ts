// Núcleo puro (sem banco) da regra efetiva em três camadas.
// Ordem, da menos para a mais específica: oficial -> grupo -> encontro.

export type Origem = "oficial" | "grupo" | "encontro";
export type Valor = string | number | boolean | null;
export type Regras = Record<string, Valor>;
export type RegraEfetiva = { chave: string; valor: Valor; origem: Origem; rotulo: string; texto: string };
export type RegrasEfetivas = Record<string, RegraEfetiva>;

const pl = (n: number, s: string, p: string) => `${n} ${n === 1 ? s : p}`;

// Como cada chave é exibida. Só apresentação: os valores vêm da configuração.
const CATALOGO: Record<string, { rotulo: string; texto: (v: Valor) => string }> = {
  jogadores_por_time: { rotulo: "Jogadores por time", texto: (v) => `${v} jogadores por time` },
  pontos_por_set: { rotulo: "Pontos por set", texto: (v) => `${v} pontos` },
  diferenca_minima: { rotulo: "Diferença mínima", texto: (v) => `diferença mínima de ${v}` },
  melhor_de_sets: {
    rotulo: "Sets por partida",
    texto: (v) => (Number(v) === 1 ? "1 set por partida" : `melhor de ${v} sets`),
  },
  pontos_set_decisivo: { rotulo: "Set decisivo", texto: (v) => `${v} pontos no set decisivo` },
  troca_de_lado_a_cada: { rotulo: "Troca de lado", texto: (v) => `aviso a cada ${v} pontos` },
  troca_de_lado_set_decisivo: { rotulo: "Troca de lado no set decisivo", texto: (v) => `aviso a cada ${v} pontos` },
  limite_partidas_seguidas: { rotulo: "Partidas seguidas", texto: (v) => `limite de ${pl(Number(v), "partida seguida", "partidas seguidas")}` },
  criterio_fila: {
    rotulo: "Fila",
    texto: (v) => (v === "mais_tempo_sem_jogar" ? "quem está há mais tempo sem jogar" : String(v)),
  },
  tempo_corrido_com_2_times: { rotulo: "Com 2 times", texto: (v) => (v ? "tempo corrido" : "por pontos") },
  times_menores_se_presenca_diferente: {
    rotulo: "Presença fora do previsto",
    texto: (v) => (v ? "times menores" : "mantém o tamanho dos times"),
  },
  valor_avulso_centavos: {
    rotulo: "Valor do avulso",
    texto: (v) => `R$ ${(Number(v) / 100).toFixed(2).replace(".", ",")}`,
  },
  jogadores_por_jogo: {
    rotulo: "Jogadores por jogo",
    texto: (v) => `${v} jogadores por jogo`,
  },
  times_em_quadra: {
    rotulo: "Times em quadra",
    texto: (v) => `${v} times jogando ao mesmo tempo`,
  },
  limite_fixos: {
    rotulo: "Limite de fixos",
    texto: (v) => `até ${v} pessoas dividindo a quadra`,
  },
  vagas_avulsas: {
    rotulo: "Vagas para avulsos",
    texto: (v) => (Number(v) === 1 ? "1 vaga por jogo" : `${v} vagas por jogo`),
  },
  confirmacao_ate: {
    rotulo: "Confirmação de presença",
    texto: (v) => (v === "inicio_do_encontro" ? "até o início do encontro" : String(v)),
  },
};

function apresentar(chave: string, valor: Valor) {
  const c = CATALOGO[chave];
  return { rotulo: c?.rotulo ?? chave, texto: c ? c.texto(valor) : String(valor) };
}

function plano(obj: unknown): Regras {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return {};
  const r: Regras = {};
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    if (v === null || ["string", "number", "boolean"].includes(typeof v)) r[k] = v as Valor;
  }
  return r;
}

export function combinarRegras(oficial: unknown, grupo: unknown, encontro: unknown): RegrasEfetivas {
  const camadas: [Origem, Regras][] = [
    ["oficial", plano(oficial)],
    ["grupo", plano(grupo)],
    ["encontro", plano(encontro)],
  ];
  const resultado: RegrasEfetivas = {};
  for (const [origem, regras] of camadas) {
    for (const [chave, valor] of Object.entries(regras)) {
      resultado[chave] = { chave, valor, origem, ...apresentar(chave, valor) };
    }
  }
  // Ordem de exibição: a do catálogo; chaves desconhecidas no fim.
  const ordem = Object.keys(CATALOGO);
  const pos = (k: string) => (ordem.indexOf(k) + 1 || ordem.length + 1);
  return Object.fromEntries(Object.entries(resultado).sort(([a], [b]) => pos(a) - pos(b)));
}

// "4 jogadores por time (grupo)"
export function descrever(r: RegraEfetiva): string {
  return `${r.texto} (${r.origem})`;
}
