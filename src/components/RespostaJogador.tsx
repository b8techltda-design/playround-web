"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { enviar } from "./enviar";
import { vibrar } from "@/lib/dispositivo";
import { Erro } from "./ui";

// Botões "Vou" / "Não vou" do jogador.
export function RespostaJogador({ token, resposta: inicial, prazoAberto, bloqueio }: { token: string; resposta: "vou" | "nao_vou" | "sem_resposta"; prazoAberto: boolean; bloqueio?: string }) {
  const router = useRouter();
  const [resposta, setResposta] = useState(inicial);
  const [erro, setErro] = useState<string>();
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<string>();

  async function responder(r: "vou" | "nao_vou") {
    if (r === resposta) return;
    setErro(undefined);
    setEnviando(true);
    const antes = resposta;
    setResposta(r);
    const res = await enviar(`/api/e/${token}/resposta`, "POST", { resposta: r });
    setEnviando(false);
    if (!res.ok) {
      setResposta(antes);
      return setErro(res.erro);
    }
    vibrar(25);
    if (res.dados?.pendente && r === "vou") setAviso("Pedido enviado. A organização vai aprovar sua entrada.");
    router.refresh();
  }

  if (bloqueio) return <p className="text-sm text-texto-2">{bloqueio}</p>;
  if (!prazoAberto) {
    return (
      <p className="text-sm text-texto-2">
        {resposta === "vou" ? "Você confirmou presença." : resposta === "nao_vou" ? "Você avisou que não vai." : "Você não respondeu."} O prazo para responder terminou.
      </p>
    );
  }

  const estilo = (ativo: boolean) =>
    `min-h-12 rounded-campo text-base font-semibold disabled:opacity-60 ${ativo ? "bg-texto text-fundo" : "bg-fundo text-texto"}`;
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-3">
        <button type="button" disabled={enviando} aria-pressed={resposta === "vou"} className={estilo(resposta === "vou")} onClick={() => responder("vou")}>Vou</button>
        <button type="button" disabled={enviando} aria-pressed={resposta === "nao_vou"} className={estilo(resposta === "nao_vou")} onClick={() => responder("nao_vou")}>Não vou</button>
      </div>
      {aviso && <p className="text-sm font-medium">{aviso}</p>}
      <Erro>{erro}</Erro>
    </div>
  );
}
