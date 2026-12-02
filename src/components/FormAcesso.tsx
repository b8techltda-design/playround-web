"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Botao, Campo, Erro } from "./ui";
import { enviar } from "./enviar";
import { TEXTO_CONSENTIMENTO } from "@/lib/consentimento";

// Primeiro acesso: só nome e celular, com consentimento obrigatório.
export function FormAcesso({ endpoint, destino, botao = "Entrar" }: { endpoint: string; destino: string; botao?: string }) {
  const router = useRouter();
  const [nome, setNome] = useState("");
  const [celular, setCelular] = useState("");
  const [aceite, setAceite] = useState(false);
  const [erro, setErro] = useState<string>();
  const [enviando, setEnviando] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(undefined);
    if (!aceite) return setErro("Para continuar, marque a caixa de consentimento.");
    setEnviando(true);
    const r = await enviar(endpoint, "POST", { nome, celular, consentimento: aceite });
    if (!r.ok) {
      setEnviando(false);
      return setErro(r.erro);
    }
    router.replace(destino);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Campo rotulo="Seu nome" name="nome" autoComplete="name" required maxLength={80} value={nome} onChange={(e) => setNome(e.target.value)} />
      <Campo
        rotulo="Celular com DDD"
        name="celular"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        placeholder="(47) 99999-9999"
        required
        value={celular}
        onChange={(e) => setCelular(e.target.value)}
      />
      <label className="flex items-start gap-3 rounded-bloco bg-superficie p-4 text-sm leading-relaxed">
        <input type="checkbox" className="mt-0.5 size-5 shrink-0" checked={aceite} onChange={(e) => setAceite(e.target.checked)} />
        <span>
          {TEXTO_CONSENTIMENTO}{" "}
          <Link href="/privacidade" className="font-semibold underline" target="_blank">
            Política de Privacidade
          </Link>
        </span>
      </label>
      <Erro>{erro}</Erro>
      <Botao type="submit" disabled={enviando}>{enviando ? "Entrando..." : botao}</Botao>
    </form>
  );
}
