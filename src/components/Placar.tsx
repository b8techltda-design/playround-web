"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { manterTelaAcesa, vibrar } from "@/lib/dispositivo";
import { COR_TIME } from "./cores";

type Time = { id: string; letra: string; jogadores: { pessoaId: string; nome: string }[] };
type EstadoPlacar = { sets: { a: number; b: number; vencedor: "a" | "b" }[]; setAtual: number; a: number; b: number; alvo: number; decisivo: boolean; setsA: number; setsB: number; trocarDeLado: boolean; encerrada: boolean; vencedor: "a" | "b" | null };
type Partida = { id: string; ordem: number; status: string; timeA: string | null; timeB: string | null; vencedor: string | null; placar: EstadoPlacar };
type Estado = { status: string; times: Time[]; partidas: Partida[]; atual: Partida | null; regras: { melhorDeSets: number } };

// Placar em tela cheia. Toque na metade do time marca ponto. Tela fica acesa.
export function Placar({ encontroId, voltar }: { encontroId: string; voltar: string }) {
  const [estado, setEstado] = useState<Estado | null>(null);
  const [erro, setErro] = useState<string>();
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<string>();
  const pendentes = useRef(0);
  const versao = useRef(0); // cada ação local invalida leituras que já estavam a caminho

  const carregar = useCallback(async () => {
    const v = versao.current;
    const r = await fetch(`/api/org/encontros/${encontroId}/jogo`, { cache: "no-store" }).catch(() => null);
    if (v !== versao.current) return; // chegou depois de um toque: descarta
    if (!r?.ok) { setErro("Sem conexão com o placar. Tentando de novo..."); return; }
    const j = await r.json();
    if (v !== versao.current) return;
    setErro(undefined);
    setEstado(j);
  }, [encontroId]);

  useEffect(() => {
    carregar();
    const t = setInterval(() => { if (pendentes.current === 0) carregar(); }, 3000);
    return () => clearInterval(t);
  }, [carregar]);

  // tela sempre acesa enquanto o placar estiver aberto
  useEffect(() => {
    let liberar: (() => Promise<void>) | null = null;
    const pedir = async () => { const t = await manterTelaAcesa(); liberar = t.liberar; };
    pedir();
    const vis = () => { if (document.visibilityState === "visible") pedir(); };
    document.addEventListener("visibilitychange", vis);
    return () => { document.removeEventListener("visibilitychange", vis); liberar?.(); };
  }, []);

  async function post(url: string, corpo?: unknown, bloquear = true) {
    versao.current++; pendentes.current++; if (bloquear) setOcupado(true);
    const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: corpo ? JSON.stringify(corpo) : undefined }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    pendentes.current--; if (bloquear) setOcupado(false);
    if (!r?.ok) { setErro(j.erro ?? "Não foi possível agora."); await carregar(); return null; }
    // O ponto/desfazer devolve o placar calculado no servidor: aplica na hora.
    if (j && typeof j.a === "number" && pendentes.current === 0) {
      versao.current++;
      setEstado((s) => s && s.atual ? { ...s, atual: { ...s.atual, placar: j } } : s);
    }
    if (pendentes.current === 0) await carregar();
    return j;
  }

  // Toque marca o ponto na hora (otimista) e envia; toques seguidos não se perdem.
  async function ponto(timeId: string) {
    if (!estado?.atual) return;
    vibrar(30);
    const lado = estado.atual.timeA === timeId ? "a" : "b";
    setEstado((s) => s && s.atual ? { ...s, atual: { ...s.atual, placar: { ...s.atual.placar, [lado]: s.atual.placar[lado] + 1, trocarDeLado: false } } } : s);
    const j = await post(`/api/org/partidas/${estado.atual.id}/ponto`, { timeId }, false);
    if (j?.trocarDeLado) { vibrar([80, 60, 80]); setAviso("Trocar de lado"); setTimeout(() => setAviso(undefined), 4000); }
    if (j?.encerrada) vibrar([150, 80, 150]);
  }

  if (!estado) return <div className="flex min-h-dvh items-center justify-center text-texto-2">Carregando placar...</div>;
  const letra = new Map(estado.times.map((t) => [t.id, t]));
  const ultima = estado.partidas.at(-1);
  const p = estado.atual ?? (ultima && ultima.status === "encerrada" ? ultima : null);

  const topo = (
    <div className="flex items-center justify-between px-4 py-3">
      <Link href={voltar} className="py-2 pr-3 text-sm font-medium text-texto-2">‹ Sair do placar</Link>
      {estado.atual && (
        <button type="button" disabled={ocupado} onClick={() => post(`/api/org/partidas/${estado.atual!.id}/desfazer`)} className="min-h-11 rounded-campo bg-superficie px-4 text-sm font-semibold">
          Desfazer
        </button>
      )}
    </div>
  );

  if (estado.status === "encerrado") {
    return <div className="min-h-dvh">{topo}<p className="p-6 text-center text-texto-2">Jogo encerrado.</p></div>;
  }

  // Sem partida em andamento: começar a próxima
  if (!estado.atual) {
    const venc = ultima?.vencedor ? letra.get(ultima.vencedor) : null;
    return (
      <div className="flex min-h-dvh flex-col">
        {topo}
        <div className="flex flex-1 flex-col items-center justify-center gap-6 p-6 text-center">
          {ultima && ultima.status === "encerrada" && venc && (
            <div>
              <p className="text-sm font-medium text-texto-2">{ultima.ordem}ª partida</p>
              <p className="mt-1 text-3xl font-extrabold" style={{ color: COR_TIME[venc.letra] }}>Time {venc.letra} venceu</p>
              <p className="mt-1 text-texto-2">{ultima.placar.sets.map((s) => `${s.a} x ${s.b}`).join(" · ")}</p>
            </div>
          )}
          <button type="button" disabled={ocupado || estado.times.length < 2}
            onClick={() => post(`/api/org/encontros/${encontroId}/partidas`)}
            className="min-h-16 w-full max-w-sm rounded-campo bg-acao text-xl font-semibold text-white disabled:opacity-60">
            {ultima ? "Começar próxima partida" : "Começar 1ª partida"}
          </button>
          <p className="text-sm text-texto-2">A fila segue a regra do grupo: quem está há mais tempo sem jogar entra.</p>
          {erro && <p className="text-sm text-erro">{erro}</p>}
        </div>
      </div>
    );
  }

  const A = letra.get(p!.timeA ?? "")!, B = letra.get(p!.timeB ?? "")!;
  const pl = p!.placar;
  const metade = (t: Time, pontos: number, sets: number) => (
    <button type="button" disabled={ocupado && false} onClick={() => ponto(t.id)}
      className="relative flex flex-1 flex-col items-center justify-center px-4 text-white active:brightness-110"
      style={{ background: COR_TIME[t.letra] }} aria-label={`Ponto para o time ${t.letra}`}>
      <p className="text-lg font-bold opacity-90">Time {t.letra}{estado.regras.melhorDeSets > 1 ? ` · sets ${sets}` : ""}</p>
      <p className="text-[9rem] font-extrabold leading-none tabular-nums">{pontos}</p>
      <p className="mt-2 line-clamp-2 max-w-xs text-center text-sm opacity-85">{t.jogadores.map((j) => j.nome.split(" ")[0]).join(" · ")}</p>
    </button>
  );

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-fundo">
      {topo}
      <div className="px-4 pb-2 text-center text-sm text-texto-2">
        {p!.ordem}ª partida · {estado.regras.melhorDeSets > 1 ? `set ${pl.setAtual}${pl.decisivo ? " (decisivo)" : ""} · ` : ""}até {pl.alvo} pontos
      </div>
      <div className="flex flex-1 flex-col gap-1">
        {metade(A, pl.a, pl.setsA)}
        {metade(B, pl.b, pl.setsB)}
      </div>
      {(aviso || pl.trocarDeLado) && (
        <div className="pointer-events-none absolute inset-x-6 top-1/2 -translate-y-1/2 rounded-bloco bg-fundo px-6 py-5 text-center text-2xl font-extrabold shadow-2xl">
          Trocar de lado
        </div>
      )}
      {erro && <p className="bg-fundo px-4 py-2 text-center text-sm text-erro">{erro}</p>}
    </div>
  );
}
