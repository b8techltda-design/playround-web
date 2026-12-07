"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { enviar } from "./enviar";
import { Erro } from "./ui";

type Pedido = { pessoaId: string; nome: string; celular: string | null; papel: "fixo" | "avulso"; solicitadoEm: string };

// Organização aprova ou recusa quem pediu para entrar no grupo fechado.
export function PedidosEntrada({ grupoId, pedidos }: { grupoId: string; pedidos: Pedido[] }) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState<string>();
  const [erro, setErro] = useState<string>();
  async function decidir(pessoaId: string, decisao: "aprovar" | "recusar") {
    setErro(undefined);
    setOcupado(pessoaId);
    const r = await enviar(`/api/org/grupos/${grupoId}/pedidos`, "POST", { pessoaId, decisao });
    setOcupado(undefined);
    if (!r.ok) return setErro(r.erro);
    router.refresh();
  }
  const botao = "min-h-10 rounded-campo px-3 text-sm font-semibold disabled:opacity-60";
  return (
    <div>
      <ul className="divide-y divide-linha rounded-bloco bg-superficie">
        {pedidos.map((p) => (
          <li key={p.pessoaId} className="px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate font-medium">{p.nome}</p>
                <p className="text-xs text-texto-2">
                  {p.papel === "fixo" ? "Pelo convite de fixos" : "Pelo link de um jogo (avulso)"}
                  {p.celular ? ` · ${p.celular.replace(/^\+55(\d{2})(\d{4,5})(\d{4})$/, "($1) $2-$3")}` : ""}
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                <button type="button" disabled={ocupado === p.pessoaId} className={`${botao} bg-texto text-fundo`} onClick={() => decidir(p.pessoaId, "aprovar")}>Aprovar</button>
                <button type="button" disabled={ocupado === p.pessoaId} className={`${botao} bg-fundo text-texto-2`} onClick={() => decidir(p.pessoaId, "recusar")}>Recusar</button>
              </div>
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-2"><Erro>{erro}</Erro></div>
    </div>
  );
}
