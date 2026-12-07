"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { enviar } from "./enviar";
import { vibrar } from "@/lib/dispositivo";
import { Botao, Campo, Erro } from "./ui";
import { reais } from "@/lib/dinheiro";

type Item = {
  pessoaId: string;
  nome: string;
  tipo: "fixo" | "avulso" | "organizacao";
  resposta: "vou" | "nao_vou" | "sem_resposta";
  respondidoEm: string | null;
  chegou: boolean;
  pagamento: "isento" | "pendente" | "pago" | null;
  valorCentavos: number;
};

const TIPO: Record<Item["tipo"], string> = { organizacao: "Organização", fixo: "Fixo", avulso: "Avulso" };
const porNome = (a: Item, b: Item) => a.nome.localeCompare(b.nome, "pt-BR", { numeric: true });

// Antes do jogo: marcar quem vai / não vai. Na quadra: conferir quem chegou.
export function PresencaJogo({ encontroId, itens: inicial, editavel, avulsosDoGrupo = [], aba }: { encontroId: string; itens: Item[]; editavel: boolean; avulsosDoGrupo?: { pessoaId: string; nome: string }[]; aba: "lista" | "quadra" | "pagamentos" }) {
  const router = useRouter();
  const [itens, setItens] = useState(inicial);
  const [ocupado, setOcupado] = useState<string>();
  const [erro, setErro] = useState<string>();
  const [novoAvulso, setNovoAvulso] = useState<{ aberto: boolean; nome: string; celular: string }>({ aberto: false, nome: "", celular: "" });

  async function pagar(pessoaId: string, pago: boolean) {
    setErro(undefined);
    setOcupado(pessoaId);
    const antes = itens;
    setItens((l) => l.map((i) => (i.pessoaId === pessoaId ? { ...i, pagamento: pago ? "pago" : "pendente" } : i)));
    const r = await enviar(`/api/org/encontros/${encontroId}/pagamento`, "POST", { pessoaId, pago });
    setOcupado(undefined);
    if (!r.ok) {
      setItens(antes);
      return setErro(r.erro);
    }
    if (pago) vibrar(25);
    router.refresh();
  }

  async function adicionarAvulso(e: React.FormEvent) {
    e.preventDefault();
    setErro(undefined);
    setOcupado("novo");
    const r = await enviar(`/api/org/encontros/${encontroId}/avulso`, "POST", { nome: novoAvulso.nome, celular: novoAvulso.celular });
    setOcupado(undefined);
    if (!r.ok) return setErro(r.erro);
    setNovoAvulso({ aberto: false, nome: "", celular: "" });
    router.refresh();
  }

  async function avulsoVai(pessoaId: string) {
    setErro(undefined);
    setOcupado(pessoaId);
    const r = await enviar(`/api/org/encontros/${encontroId}/presenca`, "POST", { pessoaId, resposta: "vou" });
    setOcupado(undefined);
    if (!r.ok) return setErro(r.erro);
    router.refresh();
  }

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

  const avulsosConfirmados = confirmados.filter((i) => i.tipo === "avulso" && i.pagamento && i.pagamento !== "isento");
  const pendentes = avulsosConfirmados.filter((i) => i.pagamento === "pendente");
  const recebido = avulsosConfirmados.filter((i) => i.pagamento === "pago").reduce((s, i) => s + i.valorCentavos, 0);

  const resumo = (cartoes: { n: number | string; t: string; destaque?: boolean }[]) => (
    <div className="grid grid-cols-3 gap-3 text-center">
      {cartoes.map((c) => (
        <div key={c.t} className="rounded-bloco bg-superficie px-2 py-3">
          <p className={`text-2xl font-bold ${c.destaque ? "text-pendente" : ""}`}>{c.n}</p>
          <p className="text-xs text-texto-2">{c.t}</p>
        </div>
      ))}
    </div>
  );

  const pagamentoBotao = (i: Item) => (
    <button
      type="button"
      disabled={!editavel || ocupado === i.pessoaId}
      onClick={() => pagar(i.pessoaId, i.pagamento !== "pago")}
      className={`${botao} min-w-32 whitespace-nowrap ${i.pagamento === "pago" ? "bg-texto text-fundo" : "bg-fundo text-pendente"}`}
    >
      {i.pagamento === "pago" ? `Pago ${reais(i.valorCentavos)}` : `Receber ${reais(i.valorCentavos)}`}
    </button>
  );

  const adicionar = editavel && (
    <div className="mt-3">
      {!novoAvulso.aberto ? (
        <Botao type="button" variante="secundario" onClick={() => setNovoAvulso({ ...novoAvulso, aberto: true })}>Adicionar avulso novo</Botao>
      ) : (
        <form onSubmit={adicionarAvulso} className="space-y-3 rounded-bloco bg-superficie p-4">
          <Campo rotulo="Nome do avulso" value={novoAvulso.nome} maxLength={80} required onChange={(e) => setNovoAvulso({ ...novoAvulso, nome: e.target.value })} className="bg-fundo" />
          <Campo rotulo="Celular (opcional)" type="tel" inputMode="tel" value={novoAvulso.celular} onChange={(e) => setNovoAvulso({ ...novoAvulso, celular: e.target.value })} className="bg-fundo" />
          <Botao type="submit" disabled={ocupado === "novo"}>Adicionar e confirmar</Botao>
          <Botao type="button" variante="secundario" className="bg-fundo" onClick={() => setNovoAvulso({ aberto: false, nome: "", celular: "" })}>Desistir</Botao>
        </form>
      )}
    </div>
  );

  // ---------- Aba LISTA: antes do jogo, quem vai e quem não vai ----------
  if (aba === "lista") {
    return (
      <div>
        <p className="mb-3 text-sm text-texto-2">Antes do jogo. As respostas pelo link aparecem aqui sozinhas; marque também quem respondeu no WhatsApp.</p>
        {resumo([
          { n: confirmados.length, t: "vão" },
          { n: naoVao.length, t: "não vão" },
          { n: semResposta.length, t: "sem resposta", destaque: semResposta.length > 0 },
        ])}
        <div className="mt-3"><Erro>{erro}</Erro></div>

        <Secao titulo="Sem resposta" total={semResposta.length}>
          {semResposta.length === 0 ? <Vazio>Todos já responderam.</Vazio> : (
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
        </Secao>

        <Secao titulo="Vão" total={confirmados.length}>
          {confirmados.length === 0 ? <Vazio>Ninguém confirmou ainda.</Vazio> : (
            <Lista>
              {confirmados.map((i, n) => (
                <Linha key={i.pessoaId} item={i} numero={n + 1}>
                  {editavel && (
                    <button type="button" disabled={ocupado === i.pessoaId} className={`${botao} bg-fundo text-texto-2`} onClick={() => alterar(i.pessoaId, { resposta: "nao_vou" })}>Não vai</button>
                  )}
                </Linha>
              ))}
            </Lista>
          )}
        </Secao>

        <Secao titulo="Não vão" total={naoVao.length}>
          {naoVao.length === 0 ? <Vazio>Ninguém avisou que não vai.</Vazio> : (
            <Lista>
              {naoVao.map((i) => (
                <Linha key={i.pessoaId} item={i}>
                  {editavel && (
                    <button type="button" disabled={ocupado === i.pessoaId} className={`${botao} bg-fundo text-texto`} onClick={() => alterar(i.pessoaId, { resposta: "vou" })}>Vai</button>
                  )}
                </Linha>
              ))}
            </Lista>
          )}
        </Secao>

        {editavel && (
          <Secao titulo="Avulsos" total={avulsosDoGrupo.length} dica="Avulsos do grupo que ainda não estão neste jogo.">
            {avulsosDoGrupo.length > 0 && (
              <Lista>
                {avulsosDoGrupo.map((a) => (
                  <li key={a.pessoaId} className="flex min-h-14 items-center justify-between gap-3 px-4 py-2">
                    <div className="min-w-0"><p className="truncate font-medium">{a.nome}</p><p className="text-xs text-texto-2">Avulso</p></div>
                    <button type="button" disabled={ocupado === a.pessoaId} className={`${botao} bg-fundo text-texto`} onClick={() => avulsoVai(a.pessoaId)}>Vai</button>
                  </li>
                ))}
              </Lista>
            )}
            {adicionar}
          </Secao>
        )}
      </div>
    );
  }

  // ---------- Aba QUADRA: conferir quem chegou ----------
  if (aba === "quadra") {
    const apareceram = [...semResposta, ...naoVao];
    return (
      <div>
        <p className="mb-3 text-sm text-texto-2">Na quadra. Toque em quem chegou.</p>
        {resumo([
          { n: confirmados.length, t: "confirmados" },
          { n: chegaram, t: "chegaram" },
          { n: confirmados.length - chegaram, t: "faltam chegar", destaque: confirmados.length - chegaram > 0 },
        ])}
        <div className="mt-3"><Erro>{erro}</Erro></div>

        <Secao titulo="Confirmados" total={confirmados.length}>
          {confirmados.length === 0 ? <Vazio>Ninguém confirmou. Use a aba Lista ou marque abaixo quem apareceu.</Vazio> : (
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
                  ) : i.chegou && <span className="text-xs font-semibold">Chegou</span>}
                </Linha>
              ))}
            </Lista>
          )}
        </Secao>

        {editavel && chegaram >= 2 && (
          <a href="?aba=times" className="mt-4 flex min-h-12 items-center justify-between rounded-bloco bg-superficie px-4 py-3 font-semibold">
            <span>Todos chegaram? Sortear os times</span><span aria-hidden>›</span>
          </a>
        )}
        {editavel && (
          <Secao titulo="Apareceu sem confirmar?" total={apareceram.length + avulsosDoGrupo.length}>
            <details className="rounded-bloco bg-superficie">
              <summary className="cursor-pointer px-4 py-3 text-sm font-medium text-texto-2">Mostrar quem não confirmou</summary>
              <ul className="divide-y divide-linha border-t border-linha">
                {apareceram.map((i) => (
                  <Linha key={i.pessoaId} item={i}>
                    <button type="button" disabled={ocupado === i.pessoaId} className={`${botao} bg-fundo text-texto`} onClick={() => alterar(i.pessoaId, { chegou: true })}>Chegou</button>
                  </Linha>
                ))}
                {avulsosDoGrupo.map((a) => (
                  <li key={a.pessoaId} className="flex min-h-14 items-center justify-between gap-3 px-4 py-2">
                    <div className="min-w-0"><p className="truncate font-medium">{a.nome}</p><p className="text-xs text-texto-2">Avulso</p></div>
                    <button type="button" disabled={ocupado === a.pessoaId} className={`${botao} bg-fundo text-texto`} onClick={() => avulsoVai(a.pessoaId)}>Vai</button>
                  </li>
                ))}
              </ul>
            </details>
            {adicionar}
          </Secao>
        )}
      </div>
    );
  }

  // ---------- Aba PAGAMENTOS: avulsos ----------
  return (
    <div>
      <p className="mb-3 text-sm text-texto-2">Avulsos deste jogo. Fixos dividem a quadra no fechamento do mês.</p>
      {resumo([
        { n: avulsosConfirmados.length, t: "avulsos" },
        { n: reais(recebido), t: "recebido" },
        { n: reais(pendentes.reduce((s, i) => s + i.valorCentavos, 0)), t: "a receber", destaque: pendentes.length > 0 },
      ])}
      <div className="mt-3"><Erro>{erro}</Erro></div>
      <Secao titulo="Avulsos" total={avulsosConfirmados.length} dica={avulsosConfirmados.length ? "Toque quando o avulso pagar." : undefined}>
        {avulsosConfirmados.length === 0 ? <Vazio>Nenhum avulso com valor a pagar neste jogo.</Vazio> : (
          <Lista>
            {avulsosConfirmados.map((i) => (
              <Linha key={i.pessoaId} item={i}>{pagamentoBotao(i)}</Linha>
            ))}
          </Lista>
        )}
      </Secao>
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

function Linha({ item, numero, children, extra }: { item: Item; numero?: number; children?: React.ReactNode; extra?: React.ReactNode }) {
  return (
    <li className="flex min-h-14 items-center justify-between gap-3 px-4 py-2">
      <div className="flex min-w-0 items-center gap-3">
        {numero !== undefined && <span className="w-5 shrink-0 text-right text-sm text-texto-2">{numero}</span>}
        <div className="min-w-0">
          <p className="truncate font-medium">{item.nome}</p>
          <p className="text-xs text-texto-2">{TIPO[item.tipo]}</p>
          {extra}
        </div>
      </div>
      <div className="shrink-0">{children}</div>
    </li>
  );
}
