"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { enviar } from "./enviar";
import { Erro } from "./ui";

// Jogadores por jogo e vagas; a organização pode ajustar só este jogo.
export function JogadoresJogo({ encontroId, capacidade, origem, sugestao, restantes, reservadosFixos, avulsos, editavel }: {
  encontroId: string; capacidade: number | null; origem: "oficial" | "grupo" | "encontro" | null; sugestao: number | null;
  restantes: number | null; reservadosFixos: number; avulsos: number; editavel: boolean;
}) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [valor, setValor] = useState(capacidade ? String(capacidade) : "");
  const [erro, setErro] = useState<string>();

  async function salvar(v: string) {
    setErro(undefined);
    const r = await enviar(`/api/org/encontros/${encontroId}`, "PATCH", { jogadoresPorJogo: v });
    if (!r.ok) return setErro(r.erro);
    setAberto(false);
    router.refresh();
  }

  return (
    <div className="mb-5 rounded-bloco bg-superficie p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-semibold">
            {capacidade ? `${capacidade} jogadores` : "Sem limite de jogadores"}
            {capacidade && origem === "encontro" ? " · só neste jogo" : ""}
          </p>
          <p className="text-sm text-texto-2">
            {capacidade
              ? `${reservadosFixos} fixos · ${avulsos} avulsos · `
              : sugestao ? `Sugestão do esporte: ${sugestao}. ` : ""}
            {restantes !== null && (
              <span className={restantes === 0 ? "font-semibold text-erro" : "font-semibold text-texto"}>
                {restantes === 0 ? "sem vagas" : `${restantes} ${restantes === 1 ? "vaga" : "vagas"} para avulso`}
              </span>
            )}
          </p>
        </div>
        {editavel && !aberto && <button type="button" className="shrink-0 py-1 text-sm font-medium text-texto-2" onClick={() => setAberto(true)}>Ajustar</button>}
      </div>
      {aberto && (
        <form className="mt-3 flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); salvar(valor); }}>
          <label className="block flex-1">
            <span className="mb-1.5 block text-sm font-medium text-texto-2">Jogadores neste jogo</span>
            <input value={valor} inputMode="numeric" placeholder={sugestao ? `Sugestão: ${sugestao}` : ""}
              onChange={(e) => setValor(e.target.value.replace(/\D/g, "").slice(0, 3))}
              className="min-h-12 w-full rounded-campo bg-fundo px-3.5 text-base text-texto outline-none focus:ring-2 focus:ring-linha" />
          </label>
          <button type="submit" className="min-h-12 rounded-campo bg-texto px-4 font-semibold text-fundo">Salvar</button>
          {origem === "encontro" && (
            <button type="button" className="min-h-12 rounded-campo bg-fundo px-3 text-sm font-semibold text-texto-2" onClick={() => salvar("")}>Usar do grupo</button>
          )}
        </form>
      )}
      <div className="mt-2"><Erro>{erro}</Erro></div>
    </div>
  );
}
