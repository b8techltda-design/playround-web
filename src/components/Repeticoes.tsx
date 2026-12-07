"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Erro } from "./ui";
import { enviar } from "./enviar";

type Item = { id: string; texto: string; local: string | null; ativa: boolean };

// Jogos que se repetem toda semana: parar ou voltar a agendar os próximos.
export function Repeticoes({ itens }: { itens: Item[] }) {
  const router = useRouter();
  const [confirmando, setConfirmando] = useState<string>();
  const [aviso, setAviso] = useState<string>();
  const [erro, setErro] = useState<string>();

  async function acao(id: string, tipo: "parar" | "retomar") {
    setErro(undefined);
    const r = await enviar(`/api/org/agendas/${id}/${tipo}`, "POST");
    if (!r.ok) return setErro(r.erro);
    setConfirmando(undefined);
    if (tipo === "parar") {
      const m = Number(r.dados?.mantidos ?? 0);
      setAviso(m ? `Repetição encerrada. ${m} jogo(s) com respostas foram mantidos; cancele-os na agenda se precisar.` : "Repetição encerrada. Os próximos jogos dela saíram da agenda.");
    } else setAviso("Repetição retomada.");
    router.refresh();
  }

  if (!itens.length) return <p className="rounded-bloco bg-superficie p-4 text-sm text-texto-2">Nenhum jogo se repete. Crie um com "Toda semana".</p>;
  return (
    <div className="space-y-3">
      <ul className="divide-y divide-linha rounded-bloco bg-superficie">
        {itens.map((a) => (
          <li key={a.id} className="px-4 py-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className={`font-semibold ${a.ativa ? "" : "text-texto-2"}`}>{a.texto}</p>
                <p className="text-sm text-texto-2">{a.local ?? "Sem quadra"} · {a.ativa ? "agendando os próximos" : "parado"}</p>
              </div>
              {a.ativa ? (
                <button type="button" className="shrink-0 py-1 text-sm font-medium text-erro" onClick={() => setConfirmando(a.id)}>Parar</button>
              ) : (
                <button type="button" className="shrink-0 py-1 text-sm font-medium text-texto" onClick={() => acao(a.id, "retomar")}>Retomar</button>
              )}
            </div>
            {confirmando === a.id && (
              <div className="mt-3 space-y-2 text-sm">
                <p>Parar de agendar? Os próximos jogos desta repetição que ainda não têm respostas saem da agenda.</p>
                <div className="flex gap-4 font-semibold">
                  <button type="button" className="py-1 text-erro" onClick={() => acao(a.id, "parar")}>Sim, parar</button>
                  <button type="button" className="py-1 text-texto-2" onClick={() => setConfirmando(undefined)}>Não</button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
      {aviso && <p className="text-sm text-texto-2">{aviso}</p>}
      <Erro>{erro}</Erro>
    </div>
  );
}
