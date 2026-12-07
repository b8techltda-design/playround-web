"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Botao, Campo, Erro, Selecao } from "./ui";
import { enviar } from "./enviar";

const DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

export function NovoJogo({ grupoId, locais, hoje, padrao }: {
  grupoId: string;
  locais: { id: string; nome: string }[];
  hoje: string;
  padrao?: { horaInicio: string; horaFim: string };
}) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [data, setData] = useState(hoje);
  const [inicio, setInicio] = useState(padrao?.horaInicio ?? "20:00");
  const [fim, setFim] = useState(padrao?.horaFim ?? "22:00");
  const [localId, setLocalId] = useState(locais[0]?.id ?? "nova");
  const [quadraNova, setQuadraNova] = useState("");
  const [repetir, setRepetir] = useState(false);
  const [erro, setErro] = useState<string>();
  const [enviando, setEnviando] = useState(false);
  const dia = DIAS[new Date(data + "T12:00:00Z").getUTCDay()] ?? "";

  if (!aberto) return <Botao type="button" variante="secundario" onClick={() => setAberto(true)}>Novo jogo</Botao>;

  async function criar(e: React.FormEvent) {
    e.preventDefault();
    setErro(undefined);
    setEnviando(true);
    const r = await enviar(`/api/org/grupos/${grupoId}/jogos`, "POST", {
      data, horaInicio: inicio, horaFim: fim,
      localId: localId === "nova" ? null : localId,
      quadraNova: localId === "nova" ? quadraNova : null,
      repetir,
    });
    setEnviando(false);
    if (!r.ok) return setErro(r.erro);
    setAberto(false);
    if (r.dados?.encontroId) router.push(`/org/encontros/${r.dados.encontroId}`);
    else router.refresh();
  }

  return (
    <form onSubmit={criar} className="space-y-4 rounded-bloco bg-superficie p-4">
      <p className="text-lg font-bold">Novo jogo</p>
      <Campo rotulo="Data" type="date" min={hoje} value={data} required onChange={(e) => setData(e.target.value)} className="bg-fundo" />
      <div className="grid grid-cols-2 gap-3">
        <Campo rotulo="Início" type="time" value={inicio} required onChange={(e) => setInicio(e.target.value)} className="bg-fundo" />
        <Campo rotulo="Fim" type="time" value={fim} required onChange={(e) => setFim(e.target.value)} className="bg-fundo" />
      </div>
      <Selecao rotulo="Quadra" value={localId} onChange={(e) => setLocalId(e.target.value)}>
        {locais.map((l) => <option key={l.id} value={l.id}>{l.nome}</option>)}
        <option value="nova">Outra quadra</option>
      </Selecao>
      {localId === "nova" && (
        <Campo rotulo="Nome da quadra" value={quadraNova} maxLength={80} required onChange={(e) => setQuadraNova(e.target.value)} className="bg-fundo" />
      )}
      <div>
        <span className="mb-1.5 block text-sm font-medium text-texto-2">Agendar os próximos?</span>
        <div className="grid grid-cols-2 gap-3">
          {[{ v: false, t: "Só este jogo" }, { v: true, t: `Toda ${dia}` }].map((o) => (
            <button
              key={String(o.v)}
              type="button"
              aria-pressed={repetir === o.v}
              onClick={() => setRepetir(o.v)}
              className={`min-h-12 rounded-campo px-2 text-sm font-semibold ${repetir === o.v ? "bg-texto text-fundo" : "bg-fundo text-texto"}`}
            >
              {o.t}
            </button>
          ))}
        </div>
        {repetir && <p className="mt-2 text-sm text-texto-2">Os jogos das próximas 8 semanas aparecem na agenda, e novos entram sozinhos.</p>}
      </div>
      <Erro>{erro}</Erro>
      <Botao type="submit" disabled={enviando}>{enviando ? "Criando..." : "Criar jogo"}</Botao>
      <Botao type="button" variante="secundario" className="bg-fundo" onClick={() => setAberto(false)}>Desistir</Botao>
    </form>
  );
}
