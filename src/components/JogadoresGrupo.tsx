"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Botao, Campo, Erro } from "./ui";
import { enviar } from "./enviar";

// Quantos jogadores participam: por time, por jogo e limite de fixos (aba Ajustes).
export function JogadoresGrupo({ grupoId, esporte, padraoPorTime, timesEmQuadra, porTime, porJogo, limiteFixos, fixosAtuais }: {
  grupoId: string; esporte: string; padraoPorTime: number | null; timesEmQuadra: number | null;
  porTime: number | null; porJogo: number | null; limiteFixos: number | null; fixosAtuais: number;
}) {
  const router = useRouter();
  const [time, setTime] = useState(porTime ? String(porTime) : "");
  const [jogo, setJogo] = useState(porJogo ? String(porJogo) : "");
  const [fixos, setFixos] = useState(limiteFixos ? String(limiteFixos) : "");
  const [erro, setErro] = useState<string>();
  const [salvo, setSalvo] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const timeEfetivo = Number(time) || padraoPorTime;
  const sugestao = timeEfetivo && timesEmQuadra ? timeEfetivo * timesEmQuadra : null;
  const so = (v: string, n: number) => v.replace(/\D/g, "").slice(0, n);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setErro(undefined); setSalvo(false); setEnviando(true);
    const r = await enviar(`/api/org/grupos/${grupoId}/configuracoes`, "PATCH", { jogadoresPorTime: time, jogadoresPorJogo: jogo, limiteFixos: fixos });
    setEnviando(false);
    if (!r.ok) return setErro(r.erro);
    setSalvo(true);
    router.refresh();
  }

  return (
    <form onSubmit={salvar} className="space-y-4 rounded-bloco bg-superficie p-4">
      <div className="grid grid-cols-2 gap-3">
        <Campo rotulo="Jogadores por time" inputMode="numeric" className="bg-fundo" placeholder={padraoPorTime ? `Padrão: ${padraoPorTime}` : ""} value={time} onChange={(e) => setTime(so(e.target.value, 2))} />
        <Campo rotulo="Jogadores por jogo" inputMode="numeric" className="bg-fundo" placeholder={sugestao ? `Sugestão: ${sugestao}` : "Sem limite"} value={jogo} onChange={(e) => setJogo(so(e.target.value, 3))} />
      </div>
      <p className="-mt-2 text-xs text-texto-2">
        {sugestao ? `${esporte}: ${timesEmQuadra} times de ${timeEfetivo} em quadra = ${sugestao}. ` : ""}
        Jogadores por jogo define as vagas: menos os fixos que não avisaram que não vão e os avulsos confirmados. Em branco = sem limite.
      </p>
      <Campo rotulo="Limite de fixos" inputMode="numeric" className="bg-fundo" placeholder="Sem limite" value={fixos} onChange={(e) => setFixos(so(e.target.value, 3))} />
      <p className="-mt-2 text-xs text-texto-2">Quantas pessoas dividem a quadra no mês, contando a organização que joga. Hoje: {fixosAtuais}.</p>
      <Erro>{erro}</Erro>
      {salvo && <p className="text-sm font-medium">Salvo.</p>}
      <Botao type="submit" disabled={enviando}>{enviando ? "Salvando..." : "Salvar jogadores"}</Botao>
    </form>
  );
}
