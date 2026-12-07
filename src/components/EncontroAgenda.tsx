"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Botao, Campo, Erro, Status } from "./ui";
import { enviar } from "./enviar";

type Props = {
  id: string;
  dataTexto: string;
  horario: string;
  horaInicio: string;
  horaFim: string;
  local: string | null;
  status: string;
  statusRotulo: string;
  motivo: string | null;
  /** No card da agenda: toque no card abre a tela do jogo. */
  abrir?: boolean;
  /** Ex.: "3 confirmados · 9 sem resposta" */
  resumo?: string;
  /** Mostra o botão para começar (ou continuar) este jogo. */
  comecar?: boolean;
};

export function EncontroAgenda(p: Props) {
  const router = useRouter();
  const [modo, setModo] = useState<"ver" | "editar" | "cancelar">("ver");
  const [inicio, setInicio] = useState(p.horaInicio.slice(0, 5));
  const [fim, setFim] = useState(p.horaFim.slice(0, 5));
  const [motivo, setMotivo] = useState("");
  const [erro, setErro] = useState<string>();
  const [enviando, setEnviando] = useState(false);
  const cancelado = p.status === "cancelado";

  async function acao(url: string, metodo: "POST" | "PATCH", corpo?: unknown) {
    setErro(undefined);
    setEnviando(true);
    const r = await enviar(url, metodo, corpo);
    setEnviando(false);
    if (!r.ok) return setErro(r.erro);
    setModo("ver");
    router.refresh();
  }

  return (
    <li className="rounded-bloco bg-superficie p-4">
      {(() => {
        const cabecalho = (
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className={`font-semibold ${cancelado ? "text-texto-2 line-through" : ""}`}>{p.dataTexto}</p>
              <p className="text-sm text-texto-2">{p.horario}{p.local ? ` · ${p.local}` : ""}</p>
              {p.resumo && <p className="mt-1 text-sm text-texto-2">{p.resumo}</p>}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Status status={p.status} rotulo={p.statusRotulo} />
              {p.abrir && <span aria-hidden className="text-lg leading-none text-texto-2">›</span>}
            </div>
          </div>
        );
        return p.abrir ? (
          <Link href={`/org/encontros/${p.id}`} className="-m-4 block p-4" aria-label={`Abrir jogo de ${p.dataTexto}`}>
            {cabecalho}
          </Link>
        ) : (
          cabecalho
        );
      })()}
      {cancelado && p.motivo && <p className="mt-2 text-sm"><span className="text-texto-2">Motivo: </span>{p.motivo}</p>}

      {modo === "ver" && p.comecar && !cancelado && p.status !== "encerrado" && (
        <Link
          href={p.status === "em_quadra" ? `/org/encontros/${p.id}/placar` : `/org/encontros/${p.id}?aba=quadra`}
          className="mt-4 flex min-h-12 w-full items-center justify-center rounded-campo bg-acao px-4 text-base font-semibold text-white"
        >
          {p.status === "em_quadra" ? "Abrir placar" : "Começar o jogo"}
        </Link>
      )}
      {modo === "ver" && (
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm font-medium">
          {!cancelado && <button type="button" className="py-1.5 text-texto" onClick={() => setModo("editar")}>Editar horário</button>}
          {!cancelado && <button type="button" className="py-1.5 text-erro" onClick={() => setModo("cancelar")}>Cancelar data</button>}
          {cancelado && <button type="button" className="py-1.5 text-texto" disabled={enviando} onClick={() => acao(`/api/org/encontros/${p.id}/reativar`, "POST")}>Reativar</button>}
          <Link href={`/org/encontros/${p.id}/regras`} className="py-1.5 text-texto-2">Regras</Link>
        </div>
      )}

      {modo === "editar" && (
        <form className="mt-3 space-y-3" onSubmit={(e) => { e.preventDefault(); acao(`/api/org/encontros/${p.id}`, "PATCH", { horaInicio: inicio, horaFim: fim }); }}>
          <div className="grid grid-cols-2 gap-3">
            <Campo rotulo="Início" type="time" value={inicio} onChange={(e) => setInicio(e.target.value)} className="bg-fundo" />
            <Campo rotulo="Fim" type="time" value={fim} onChange={(e) => setFim(e.target.value)} className="bg-fundo" />
          </div>
          <Erro>{erro}</Erro>
          <Botao type="submit" disabled={enviando}>Salvar horário</Botao>
          <Botao type="button" variante="secundario" className="bg-fundo" onClick={() => setModo("ver")}>Desistir</Botao>
        </form>
      )}

      {modo === "cancelar" && (
        <form className="mt-3 space-y-3" onSubmit={(e) => { e.preventDefault(); acao(`/api/org/encontros/${p.id}/cancelar`, "POST", { motivo }); }}>
          <Campo rotulo="Motivo do cancelamento" value={motivo} maxLength={200} required onChange={(e) => setMotivo(e.target.value)} className="bg-fundo" placeholder="Ex.: feriado, chuva" />
          <Erro>{erro}</Erro>
          <Botao type="submit" disabled={enviando}>Cancelar esta data</Botao>
          <Botao type="button" variante="secundario" className="bg-fundo" onClick={() => setModo("ver")}>Desistir</Botao>
        </form>
      )}
      {modo === "ver" && <Erro>{erro}</Erro>}
    </li>
  );
}
