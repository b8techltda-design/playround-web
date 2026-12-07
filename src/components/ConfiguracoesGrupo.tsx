"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Botao, Campo, Erro } from "./ui";
import { enviar } from "./enviar";

const paraTexto = (c: number | null) => (c === null ? "" : (c / 100).toFixed(2).replace(".", ","));

export function ConfiguracoesGrupo({ grupoId, valorAvulsoCentavos, quadras }: {
  grupoId: string;
  valorAvulsoCentavos: number;
  quadras: { id: string; nome: string; valorMensalCentavos: number | null }[];
}) {
  const router = useRouter();
  const [avulso, setAvulso] = useState(paraTexto(valorAvulsoCentavos));
  const [valores, setValores] = useState<Record<string, string>>(Object.fromEntries(quadras.map((q) => [q.id, paraTexto(q.valorMensalCentavos)])));
  const [erro, setErro] = useState<string>();
  const [salvo, setSalvo] = useState(false);
  const [enviando, setEnviando] = useState(false);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setErro(undefined);
    setSalvo(false);
    setEnviando(true);
    const r = await enviar(`/api/org/grupos/${grupoId}/configuracoes`, "PATCH", {
      valorAvulso: avulso || "0",
      quadras: quadras.map((q) => ({ id: q.id, valorMensal: valores[q.id] ?? "" })),
    });
    setEnviando(false);
    if (!r.ok) return setErro(r.erro);
    setSalvo(true);
    router.refresh();
  }

  return (
    <form onSubmit={salvar} className="space-y-6">
      <section className="space-y-2">
        <h2 className="text-lg font-bold">Avulso</h2>
        <p className="text-sm text-texto-2">Quanto o avulso paga por jogo. Use 0 para gratuito.</p>
        <Campo rotulo="Valor por jogo (R$)" inputMode="decimal" placeholder="15,00" value={avulso} onChange={(e) => setAvulso(e.target.value)} />
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-bold">Quadras</h2>
        <p className="text-sm text-texto-2">Valor do aluguel no mês. Fixos e organização dividem esse valor, descontado o que os avulsos pagaram no mês anterior.</p>
        {quadras.length === 0 && <p className="rounded-bloco bg-superficie p-4 text-sm text-texto-2">Nenhuma quadra cadastrada.</p>}
        {quadras.map((q) => (
          <Campo
            key={q.id}
            rotulo={`${q.nome}: valor mensal (R$)`}
            inputMode="decimal"
            placeholder="600,00"
            value={valores[q.id] ?? ""}
            onChange={(e) => setValores({ ...valores, [q.id]: e.target.value })}
          />
        ))}
      </section>

      <Erro>{erro}</Erro>
      {salvo && <p className="text-sm font-medium">Valores salvos.</p>}
      <Botao type="submit" disabled={enviando}>{enviando ? "Salvando..." : "Salvar valores"}</Botao>
    </form>
  );
}
