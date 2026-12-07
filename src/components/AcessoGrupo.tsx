"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { enviar } from "./enviar";
import { Erro } from "./ui";

// Regra de entrada do grupo (aba Ajustes).
export function AcessoGrupo({ grupoId, acesso: inicial }: { grupoId: string; acesso: "aberto" | "fechado" }) {
  const router = useRouter();
  const [acesso, setAcesso] = useState(inicial);
  const [erro, setErro] = useState<string>();
  async function mudar(v: "aberto" | "fechado") {
    if (v === acesso) return;
    setErro(undefined);
    const antes = acesso;
    setAcesso(v);
    const r = await enviar(`/api/org/grupos/${grupoId}/configuracoes`, "PATCH", { acesso: v });
    if (!r.ok) {
      setAcesso(antes);
      return setErro(r.erro);
    }
    router.refresh();
  }
  return (
    <div className="space-y-3">
      {[
        { v: "fechado" as const, t: "Fechado", d: "Só entra quem recebeu o link, e você aprova cada entrada." },
        { v: "aberto" as const, t: "Aberto", d: "Qualquer pessoa com o link entra e já pode confirmar a vaga." },
      ].map((o) => (
        <button
          key={o.v}
          type="button"
          onClick={() => mudar(o.v)}
          aria-pressed={acesso === o.v}
          className={`block w-full rounded-campo p-4 text-left ${acesso === o.v ? "bg-texto text-fundo" : "bg-superficie text-texto"}`}
        >
          <span className="block text-base font-semibold">{o.t}</span>
          <span className={`block text-sm ${acesso === o.v ? "opacity-80" : "text-texto-2"}`}>{o.d}</span>
        </button>
      ))}
      <Erro>{erro}</Erro>
    </div>
  );
}
