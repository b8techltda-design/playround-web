"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Botao, Campo, Erro } from "./ui";
import { enviar } from "./enviar";

const paraTexto = (c: number | null) => (c === null ? "" : (c / 100).toFixed(2).replace(".", ","));
const mascaraCep = (t: string) => { const d = t.replace(/\D/g, "").slice(0, 8); return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d; };

type Quadra = { id: string; nome: string; valorMensalCentavos: number | null; cep: string | null; local: string | null };

export function ConfiguracoesGrupo({ grupoId, valorAvulsoCentavos, jogadoresPorJogo, sugestao, esporte, limiteFixos, fixosAtuais, acesso, quadras }: {
  grupoId: string;
  valorAvulsoCentavos: number;
  jogadoresPorJogo: number | null;
  sugestao: number | null;
  esporte: string;
  limiteFixos: number | null;
  fixosAtuais: number;
  acesso: "aberto" | "fechado";
  quadras: Quadra[];
}) {
  const router = useRouter();
  const [avulso, setAvulso] = useState(paraTexto(valorAvulsoCentavos));
  const [jogadores, setJogadores] = useState(jogadoresPorJogo === null ? "" : String(jogadoresPorJogo));
  const [limite, setLimite] = useState(limiteFixos === null ? "" : String(limiteFixos));
  const [valores, setValores] = useState<Record<string, string>>(Object.fromEntries(quadras.map((q) => [q.id, paraTexto(q.valorMensalCentavos)])));
  const [ceps, setCeps] = useState<Record<string, string>>(Object.fromEntries(quadras.map((q) => [q.id, q.cep ? mascaraCep(q.cep) : ""])));
  const [locais, setLocais] = useState<Record<string, string | null>>(Object.fromEntries(quadras.map((q) => [q.id, q.local])));
  const [erro, setErro] = useState<string>();
  const [salvo, setSalvo] = useState(false);
  const [enviando, setEnviando] = useState(false);

  async function conferirCep(id: string, valor: string) {
    const d = valor.replace(/\D/g, "");
    if (d.length !== 8) return setLocais((l) => ({ ...l, [id]: null }));
    const r = await fetch(`/api/cep/${d}`).then((x) => x.json()).catch(() => null);
    setLocais((l) => ({ ...l, [id]: r?.cidade ? `${r.bairro ? `${r.bairro}, ` : ""}${r.cidade}/${r.uf}` : "CEP não encontrado" }));
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setErro(undefined);
    setSalvo(false);
    setEnviando(true);
    const r = await enviar(`/api/org/grupos/${grupoId}/configuracoes`, "PATCH", {
      valorAvulso: avulso || "0",
      jogadoresPorJogo: jogadores.trim(),
      limiteFixos: limite.trim(),
      quadras: quadras.map((q) => ({ id: q.id, valorMensal: valores[q.id] ?? "", cep: ceps[q.id] ?? "" })),
    });
    setEnviando(false);
    if (!r.ok) return setErro(r.erro);
    setSalvo(true);
    router.refresh();
  }

  return (
    <form onSubmit={salvar} className="space-y-8">
      <section className="space-y-3">
        <h2 className="text-lg font-bold">Jogadores por jogo</h2>
        <Campo rotulo="Quantos jogadores por jogo" inputMode="numeric" placeholder={sugestao ? `Sugestão: ${sugestao}` : "Sem limite"} value={jogadores}
          onChange={(e) => setJogadores(e.target.value.replace(/\D/g, "").slice(0, 3))} />
        <p className="-mt-1 text-xs text-texto-2">
          {sugestao ? `Sugestão para ${esporte.toLowerCase()} com a regra do grupo: ${sugestao}. ` : ""}
          Vagas disponíveis = este número menos os fixos (até avisarem que não vão) e os avulsos confirmados. Em branco = sem limite. Dá para ajustar em cada jogo.
          {acesso === "aberto" ? " Com o número definido e CEP na quadra, os jogos com vaga aparecem na busca." : ""}
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold">Avulsos</h2>
        <Campo rotulo="Valor por jogo (R$)" inputMode="decimal" placeholder="15,00" value={avulso} onChange={(e) => setAvulso(e.target.value)} />
        <p className="-mt-1 text-xs text-texto-2">Use 0 para gratuito.</p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold">Fixos</h2>
        <Campo rotulo="Limite de fixos" inputMode="numeric" placeholder="Sem limite" value={limite} onChange={(e) => setLimite(e.target.value.replace(/\D/g, "").slice(0, 3))} />
        <p className="-mt-1 text-xs text-texto-2">
          Quantas pessoas dividem a quadra, contando a organização que joga. Hoje: {fixosAtuais}.{" "}
          {acesso === "aberto" ? "Com limite e CEP na quadra, o grupo aparece na busca enquanto houver vaga." : ""}
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold">Quadras</h2>
        <p className="text-sm text-texto-2">Valor do aluguel no mês e CEP. Fixos e organização dividem o valor, descontado o que os avulsos pagaram no mês anterior.</p>
        {quadras.length === 0 && <p className="rounded-bloco bg-superficie p-4 text-sm text-texto-2">Nenhuma quadra cadastrada.</p>}
        {quadras.map((q) => (
          <div key={q.id} className="space-y-3 rounded-bloco bg-superficie p-4">
            <p className="font-semibold">{q.nome}</p>
            <Campo rotulo="Valor mensal (R$)" inputMode="decimal" placeholder="600,00" value={valores[q.id] ?? ""} className="bg-fundo"
              onChange={(e) => setValores({ ...valores, [q.id]: e.target.value })} />
            <Campo rotulo="CEP da quadra" inputMode="numeric" placeholder="00000-000" value={ceps[q.id] ?? ""} className="bg-fundo"
              onChange={(e) => { const v = mascaraCep(e.target.value); setCeps({ ...ceps, [q.id]: v }); conferirCep(q.id, v); }} />
            {locais[q.id] && <p className="text-sm text-texto-2">{locais[q.id]}</p>}
          </div>
        ))}
      </section>

      <Erro>{erro}</Erro>
      {salvo && <p className="text-sm font-medium">Valores salvos.</p>}
      <Botao type="submit" disabled={enviando}>{enviando ? "Salvando..." : "Salvar"}</Botao>
    </form>
  );
}
