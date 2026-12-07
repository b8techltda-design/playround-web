"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Botao, Erro } from "./ui";
import { enviar } from "./enviar";
import { linkWhatsApp } from "@/lib/dispositivo";

export function AcoesFinanceiro({ grupoId, mes, fechado, mensagem }: { grupoId: string; mes: string; fechado: boolean; mensagem: string }) {
  const router = useRouter();
  const [confirmar, setConfirmar] = useState(false);
  const [erro, setErro] = useState<string>();
  const [enviando, setEnviando] = useState(false);

  async function acao(a: "fechar" | "reabrir") {
    setErro(undefined);
    setEnviando(true);
    const r = await enviar(`/api/org/grupos/${grupoId}/financeiro`, "POST", { mes, acao: a });
    setEnviando(false);
    if (!r.ok) return setErro(r.erro);
    setConfirmar(false);
    router.refresh();
  }

  return (
    <div className="space-y-3">
      <a href={linkWhatsApp(mensagem)} target="_blank" rel="noopener noreferrer"
        className="inline-flex min-h-12 w-full items-center justify-center rounded-campo bg-acao px-4 text-base font-semibold text-white">
        Enviar resumo no WhatsApp
      </a>
      {!fechado && !confirmar && <Botao type="button" variante="secundario" onClick={() => setConfirmar(true)}>Fechar o mês</Botao>}
      {!fechado && confirmar && (
        <div className="space-y-3 rounded-bloco bg-superficie p-4">
          <p className="text-sm">Fechar guarda estes números. O crédito para o próximo mês fica definido e pagamentos marcados depois entram no mês em que forem pagos.</p>
          <Botao type="button" disabled={enviando} onClick={() => acao("fechar")}>Fechar o mês</Botao>
          <Botao type="button" variante="secundario" className="bg-fundo" onClick={() => setConfirmar(false)}>Desistir</Botao>
        </div>
      )}
      {fechado && <Botao type="button" variante="secundario" disabled={enviando} onClick={() => acao("reabrir")}>Reabrir o mês</Botao>}
      <Erro>{erro}</Erro>
    </div>
  );
}
