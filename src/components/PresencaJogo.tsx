"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { enviar } from "./enviar";
import { vibrar } from "@/lib/dispositivo";
import { Erro } from "./ui";

type Item = {
  pessoaId: string;
  nome: string;
  tipo: "fixo" | "avulso" | "organizacao";
  resposta: "vou" | "nao_vou" | "sem_resposta";
  respondidoEm: string | null;
  chegou: boolean;
  pagamento: "isento" | "pendente" | "pago" | null;
};

const TIPO: Record<Item["tipo"], string> = { organizacao: "Organização", fixo: "Fixo", avulso: "Avulso" };
const porNome = (a: Item, b: Item) => a.nome.localeCompare(b.nome, "pt-BR", { numeric: true });

// Antes do jogo: marcar quem vai / não vai. Na quadra: conferir quem chegou.
export function PresencaJogo({ encontroId, itens: inicial, editavel }: { encontroId: string; itens: Item[]; editavel: boolean }) {
  const router = useRouter();
  const [itens, setItens] = useState(inicial);
  const [ocupado, setOcupado] = useState<string>();
  const [erro, setErro] = useState<string>();

  async function alterar(pessoaId: string, mudanca: { resposta?: Item["resposta"]; chegou?: boolean }) {
    setErro(undefined);
    setOcupado(pessoaId);
    const antes = itens;
    // atualização otimista
    setItens((lista) => lista.map((i) => {
      if (i.pessoaId !== pessoaId) return i;
      const n = { ...i, ...mudanca };
      if (mudanca.chegou) n.resposta = "vou";
      if (mudanca.resposta && mudanca.resposta !== "vou") n.chegou = false;
      if (mudanca.resposta && mudanca.resposta !== i.resposta) n.respondidoEm = mudanca.resposta === "sem_resposta" ? null : new Date().toISOString();
      return n;
    }));
    if (mudanca.chegou) vibrar(25);
    const r = await enviar(`/api/org/encontros/${encontroId}/presenca`, "POST", { pessoaId, ...mudanca });
    setOcupado(undefined);
    if (!r.ok) {
      setItens(antes);
      return setErro(r.erro);
    }
    router.refresh();
  }

  const confirmados = itens.filter((i) => i.resposta === "vou")
    .sort((a, b) => (a.respondidoEm ?? "").localeCompare(b.respondidoEm ?? "") || porNome(a, b));
  const semResposta = itens.filter((i) => i.resposta === "sem_resposta").sort(porNome);
  const naoVao = itens.filter((i) => i.resposta === "nao_vou").sort(porNome);
  const chegaram = confirmados.filter((i) => i.chegou).length;

  const botao = "min-h-10 rounded-campo px-3 text-sm font-semibold disabled:opacity-60";

  return (
    <div>
      <div className="mt-4 grid grid-cols-3 gap-3 text-center">
        {[
          { n: confirmados.length, t: "confirmados" },
          { n: chegaram, t: "chegaram" },
          { n: confirmados.length - chegaram, t: "faltam chegar" },
        ].map((c) => (
          <div key={c.t} className="rounded-bloco bg-superficie px-2 py-3">
            <p className="text-2xl font-bold">{c.n}</p>
            <p className="text-xs text-texto-2">{c.t}</p>
          </div>
        ))}
      </div>
      <div className="mt-3"><Erro>{erro}</Erro></div>

      <Secao titulo="Confirmados" total={confirmados.length} dica={editavel && confirmados.length ? "Na quadra, toque em quem chegou." : undefined}>
        {confirmados.length === 0 ? (
          <Vazio>Ninguém confirmou ainda.</Vazio>
        ) : (
          <Lista>
            {confirmados.map((i, n) => (
              <Linha key={i.pessoaId} item={i} numero={n + 1}>
                {editavel ? (
                  <button
                    type="button"
                    disabled={ocupado === i.pessoaId}
                    aria-pressed={i.chegou}
                    onClick={() => alterar(i.pessoaId, { chegou: !i.chegou })}
                    className={`${botao} min-w-28 ${i.chegou ? "bg-texto text-fundo" : "bg-fundo text-texto"}`}
                  >
                    {i.chegou ? "Chegou" : "Marcar chegada"}
                  </button>
                ) : (
                  i.chegou && <span className="text-xs font-semibold">Chegou</span>
                )}
              </Linha>
            ))}
          </Lista>
        )}
      </Secao>

      <Secao titulo="Sem resposta" total={semResposta.length} dica={editavel && semResposta.length ? "Marque quem respondeu no grupo do WhatsApp. Se a pessoa apareceu na quadra, marque a chegada." : undefined}>
        {semResposta.length === 0 ? (
          <Vazio>Todos já responderam.</Vazio>
        ) : (
          <Lista>
            {semResposta.map((i) => (
              <Linha key={i.pessoaId} item={i}>
                {editavel && (
                  <div className="flex gap-2">
                    <button type="button" disabled={ocupado === i.pessoaId} className={`${botao} bg-fundo text-texto`} onClick={() => alterar(i.pessoaId, { resposta: "vou" })}>Vai</button>
                    <button type="button" disabled={ocupado === i.pessoaId} className={`${botao} bg-fundo text-texto-2`} onClick={() => alterar(i.pessoaId, { resposta: "nao_vou" })}>Não vai</button>
                  </div>
                )}
              </Linha>
            ))}
          </Lista>
        )}
        {editavel && semResposta.length > 0 && (
          <p className="mt-2 text-xs text-texto-2">Chegou sem ter confirmado? Toque em "Vai" e depois em "Marcar chegada".</p>
        )}
      </Secao>

      {(naoVao.length > 0 || editavel) && (
        <Secao titulo="Não vão" total={naoVao.length}>
          {naoVao.length === 0 ? (
            <Vazio>Ninguém avisou que não vai.</Vazio>
          ) : (
            <Lista>
              {naoVao.map((i) => (
                <Linha key={i.pessoaId} item={i}>
                  {editavel && (
                    <button type="button" disabled={ocupado === i.pessoaId} className={`${botao} bg-fundo text-texto`} onClick={() => alterar(i.pessoaId, { resposta: "vou" })}>Mudou: vai</button>
                  )}
                </Linha>
              ))}
            </Lista>
          )}
        </Secao>
      )}

      {editavel && confirmados.length > 0 && (
        <details className="mt-4">
          <summary className="cursor-pointer py-2 text-sm font-medium text-texto-2">Desfazer uma confirmação</summary>
          <Lista>
            {confirmados.map((i) => (
              <Linha key={i.pessoaId} item={i}>
                <div className="flex gap-2">
                  <button type="button" disabled={ocupado === i.pessoaId} className={`${botao} bg-fundo text-texto-2`} onClick={() => alterar(i.pessoaId, { resposta: "sem_resposta" })}>Sem resposta</button>
                  <button type="button" disabled={ocupado === i.pessoaId} className={`${botao} bg-fundo text-texto-2`} onClick={() => alterar(i.pessoaId, { resposta: "nao_vou" })}>Não vai</button>
                </div>
              </Linha>
            ))}
          </Lista>
        </details>
      )}
    </div>
  );
}

function Secao({ titulo, total, dica, children }: { titulo: string; total: number; dica?: string; children: React.ReactNode }) {
  return (
    <section className="mt-6">
      <h2 className="flex items-baseline justify-between text-lg font-bold">
        <span>{titulo}</span>
        <span className="text-sm font-semibold text-texto-2">{total}</span>
      </h2>
      {dica && <p className="mb-2 text-sm text-texto-2">{dica}</p>}
      <div className={dica ? "" : "mt-2"}>{children}</div>
    </section>
  );
}

function Lista({ children }: { children: React.ReactNode }) {
  return <ul className="divide-y divide-linha rounded-bloco bg-superficie">{children}</ul>;
}

function Vazio({ children }: { children: React.ReactNode }) {
  return <p className="rounded-bloco bg-superficie p-4 text-sm text-texto-2">{children}</p>;
}

function Linha({ item, numero, children }: { item: Item; numero?: number; children?: React.ReactNode }) {
  return (
    <li className="flex min-h-14 items-center justify-between gap-3 px-4 py-2">
      <div className="flex min-w-0 items-center gap-3">
        {numero !== undefined && <span className="w-5 shrink-0 text-right text-sm text-texto-2">{numero}</span>}
        <div className="min-w-0">
          <p className="truncate font-medium">{item.nome}</p>
          <p className="text-xs text-texto-2">
            {TIPO[item.tipo]}
            {item.pagamento === "pendente" && <span className="text-pendente"> · pagamento pendente</span>}
          </p>
        </div>
      </div>
      <div className="shrink-0">{children}</div>
    </li>
  );
}
