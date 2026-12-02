"use client";
import { useState } from "react";
import { Botao, Bloco, Campo, Erro } from "./ui";
import { enviar } from "./enviar";

export function FormLinkMagico() {
  const [email, setEmail] = useState("");
  const [erro, setErro] = useState<string>();
  const [enviado, setEnviado] = useState(false);
  const [enviando, setEnviando] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(undefined);
    setEnviando(true);
    const r = await enviar("/api/auth/link-magico", "POST", { email });
    setEnviando(false);
    if (!r.ok) return setErro(r.erro);
    setEnviado(true);
  }

  if (enviado) {
    return (
      <Bloco>
        <p className="font-semibold">Confira seu e-mail</p>
        <p className="mt-1 text-sm text-texto-2">
          Enviamos um link de acesso para {email}. Ele vale por 15 minutos.
        </p>
      </Bloco>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Campo rotulo="Seu e-mail" type="email" inputMode="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      <Erro>{erro}</Erro>
      <Botao type="submit" disabled={enviando}>{enviando ? "Enviando..." : "Receber link de acesso"}</Botao>
    </form>
  );
}
