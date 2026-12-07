"use client";
import { useEffect, useState } from "react";
import { COR_TIME } from "./cores";

type Time = { id: string; letra: string; jogadores: { pessoaId: string; nome: string }[] };
type Partida = { id: string; ordem: number; status: string; timeA: string | null; timeB: string | null; vencedor: string | null; placar: { a: number; b: number; setsA: number; setsB: number; sets: { a: number; b: number }[] } };
type Estado = { status: string; times: Time[]; partidas: Partida[]; atual: Partida | null; eu: string };

// Para o jogador: em que time caiu e o placar ao vivo (atualiza a cada 5 s).
export function PlacarAoVivo({ token }: { token: string }) {
  const [e, setE] = useState<Estado | null>(null);
  useEffect(() => {
    let ativo = true;
    const carregar = () => fetch(`/api/e/${token}/placar`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => ativo && j && setE(j)).catch(() => {});
    carregar();
    const t = setInterval(carregar, 5000);
    return () => { ativo = false; clearInterval(t); };
  }, [token]);
  if (!e || !e.times.length) return null;
  const meu = e.times.find((t) => t.jogadores.some((j) => j.pessoaId === e.eu));
  const letra = new Map(e.times.map((t) => [t.id, t.letra]));
  const p = e.atual;
  return (
    <section className="mt-6 space-y-4">
      {meu && (
        <div className="rounded-bloco p-4 text-white" style={{ background: COR_TIME[meu.letra] }}>
          <p className="text-sm font-medium opacity-90">Seu time</p>
          <p className="text-2xl font-extrabold">Time {meu.letra}</p>
          <p className="mt-1 text-sm opacity-90">{meu.jogadores.map((j) => j.nome).join(" · ")}</p>
        </div>
      )}
      {p && (
        <div className="rounded-bloco bg-superficie p-4">
          <p className="text-sm text-texto-2">{p.ordem}ª partida · ao vivo</p>
          <div className="mt-2 flex items-center justify-around text-center">
            {[{ id: p.timeA, pts: p.placar.a }, { id: p.timeB, pts: p.placar.b }].map((x, i) => (
              <div key={i}>
                <p className="text-sm font-bold" style={{ color: COR_TIME[letra.get(x.id ?? "") ?? "A"] }}>Time {letra.get(x.id ?? "")}</p>
                <p className="text-5xl font-extrabold tabular-nums">{x.pts}</p>
              </div>
            ))}
          </div>
        </div>
      )}
      <details className="rounded-bloco bg-superficie">
        <summary className="cursor-pointer px-4 py-3 text-sm font-medium text-texto-2">Todos os times e partidas</summary>
        <div className="space-y-3 px-4 pb-4">
          {e.times.map((t) => (
            <p key={t.id} className="text-sm"><span className="font-bold" style={{ color: COR_TIME[t.letra] }}>Time {t.letra}:</span> {t.jogadores.map((j) => j.nome).join(", ")}</p>
          ))}
          {e.partidas.filter((x) => x.status === "encerrada").map((x) => (
            <p key={x.id} className="text-sm text-texto-2">{x.ordem}ª · {letra.get(x.timeA ?? "")} x {letra.get(x.timeB ?? "")} · {x.placar.sets.map((s) => `${s.a}x${s.b}`).join(" ")}{x.vencedor ? ` · venceu ${letra.get(x.vencedor)}` : ""}</p>
          ))}
        </div>
      </details>
    </section>
  );
}
