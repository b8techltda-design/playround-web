"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Botao, Erro } from "./ui";
import { enviar } from "./enviar";
import { COR_TIME } from "./cores";

type Time = { id: string; letra: string; jogadores: { pessoaId: string; nome: string }[] };
type Partida = { id: string; ordem: number; status: string; timeA: string | null; timeB: string | null; vencedor: string | null; placar: { a: number; b: number; sets: { a: number; b: number }[]; setsA: number; setsB: number } };

// Aba Times: sortear, ajustar, partidas e abrir o placar.
export function TimesJogo({ encontroId, status, presentes, porTime, times, partidas }: {
  encontroId: string; status: string; presentes: number; porTime: number; times: Time[]; partidas: Partida[];
}) {
  const router = useRouter();
  const [erro, setErro] = useState<string>();
  const [ocupado, setOcupado] = useState(false);
  const [confirmarFim, setConfirmarFim] = useState(false);
  const temPontos = partidas.some((p) => p.placar.a + p.placar.b + p.placar.sets.length > 0);
  const letra = new Map(times.map((t) => [t.id, t.letra]));

  async function acao(url: string, corpo?: unknown) {
    setErro(undefined); setOcupado(true);
    const r = await enviar(url, "POST", corpo);
    setOcupado(false);
    if (!r.ok) { setErro(r.erro); return false; }
    router.refresh();
    return true;
  }

  if (status === "encerrado" && !times.length) return <p className="rounded-bloco bg-superficie p-4 text-sm text-texto-2">Jogo encerrado.</p>;

  if (!times.length) {
    const qtd = Math.max(2, Math.floor(presentes / Math.max(1, porTime)));
    return (
      <div className="space-y-4">
        <div className="rounded-bloco bg-superficie p-4">
          <p className="font-semibold">{presentes} {presentes === 1 ? "pessoa chegou" : "pessoas chegaram"}</p>
          <p className="text-sm text-texto-2">
            {presentes >= 2 ? `O sorteio forma ${Math.min(4, qtd)} times de cerca de ${Math.ceil(presentes / Math.min(4, qtd))} jogadores, com quem chegou.` : "Marque a chegada na aba Quadra antes de sortear."}
          </p>
        </div>
        <Erro>{erro}</Erro>
        <Botao type="button" disabled={ocupado || presentes < 2} onClick={() => acao(`/api/org/encontros/${encontroId}/sorteio`)}>
          {ocupado ? "Sorteando..." : "Começar e sortear times"}
        </Botao>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {status !== "encerrado" && (
        <Link href={`/org/encontros/${encontroId}/placar`} className="flex min-h-14 items-center justify-center rounded-campo bg-acao text-lg font-semibold text-white">
          Abrir placar
        </Link>
      )}

      <section>
        <h2 className="mb-2 text-lg font-bold">Times</h2>
        <div className="grid grid-cols-2 gap-3">
          {times.map((t) => (
            <div key={t.id} className="rounded-bloco bg-superficie p-3">
              <p className="mb-2 flex items-center gap-2 font-bold">
                <span className="inline-block size-3 rounded-full" style={{ background: COR_TIME[t.letra] }} />
                Time {t.letra} <span className="text-xs font-medium text-texto-2">{t.jogadores.length}</span>
              </p>
              <ul className="space-y-1">
                {t.jogadores.map((j) => (
                  <li key={j.pessoaId} className="text-sm">
                    {status !== "encerrado" ? (
                      <label className="flex items-center justify-between gap-1">
                        <span className="truncate">{j.nome}</span>
                        <select
                          aria-label={`Mover ${j.nome}`}
                          value={t.id}
                          disabled={ocupado}
                          onChange={(e) => acao(`/api/org/encontros/${encontroId}/mover`, { pessoaId: j.pessoaId, timeId: e.target.value })}
                          className="w-10 shrink-0 rounded bg-fundo text-xs text-texto-2"
                        >
                          {times.map((o) => <option key={o.id} value={o.id}>{o.letra}</option>)}
                        </select>
                      </label>
                    ) : <span>{j.nome}</span>}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        {status !== "encerrado" && <p className="mt-2 text-xs text-texto-2">Para trocar alguém de time, use a letra ao lado do nome.</p>}
      </section>

      {partidas.length > 0 && (
        <section>
          <h2 className="mb-2 text-lg font-bold">Partidas</h2>
          <ul className="divide-y divide-linha rounded-bloco bg-superficie">
            {partidas.map((p) => {
              const a = letra.get(p.timeA ?? "") ?? "?", b = letra.get(p.timeB ?? "") ?? "?";
              const placar = p.placar.sets.length && p.status === "encerrada"
                ? p.placar.sets.map((s) => `${s.a}x${s.b}`).join(" · ")
                : `${p.placar.a} x ${p.placar.b}`;
              return (
                <li key={p.id} className="flex min-h-12 items-center justify-between gap-3 px-4 py-2 text-sm">
                  <span className="font-semibold">{p.ordem}ª · {a} x {b}</span>
                  <span className="text-texto-2">
                    {placar}{p.status === "em_andamento" ? " · em andamento" : p.vencedor ? ` · venceu ${letra.get(p.vencedor)}` : ""}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <Erro>{erro}</Erro>
      {status !== "encerrado" && (
        <div className="space-y-3">
          {!temPontos && <Botao type="button" variante="secundario" disabled={ocupado} onClick={() => acao(`/api/org/encontros/${encontroId}/sorteio`)}>Sortear de novo</Botao>}
          {!confirmarFim ? (
            <Botao type="button" variante="secundario" onClick={() => setConfirmarFim(true)}>Encerrar o jogo</Botao>
          ) : (
            <div className="space-y-3 rounded-bloco bg-superficie p-4">
              <p className="text-sm">Encerrar o jogo de hoje? A partida em andamento é fechada no placar atual.</p>
              <Botao type="button" disabled={ocupado} onClick={() => acao(`/api/org/encontros/${encontroId}/encerrar`).then((ok) => ok && setConfirmarFim(false))}>Encerrar o jogo</Botao>
              <Botao type="button" variante="secundario" className="bg-fundo" onClick={() => setConfirmarFim(false)}>Desistir</Botao>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
