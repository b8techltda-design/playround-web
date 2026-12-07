"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Botao, Campo, Erro, Selecao } from "./ui";
import { enviar } from "./enviar";

const DIAS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

// Criar grupo em no máximo três telas.
export function CriarGrupo({ modalidades }: { modalidades: { id: string; nome: string; jogadoresPorTime: number | null; timesEmQuadra: number | null }[] }) {
  const router = useRouter();
  const [passo, setPasso] = useState(1);
  const [nome, setNome] = useState("");
  const [modalidadeId, setModalidadeId] = useState(modalidades[0]?.id ?? "");
  const [joga, setJoga] = useState<boolean | null>(null);
  const [quadra, setQuadra] = useState("");
  const [endereco, setEndereco] = useState("");
  const [cep, setCep] = useState("");
  const [localCep, setLocalCep] = useState<string>();
  const [diaSemana, setDiaSemana] = useState(3);
  const [horaInicio, setHoraInicio] = useState("20:00");
  const [horaFim, setHoraFim] = useState("22:00");
  const [repetir, setRepetir] = useState(true);
  const [acesso, setAcesso] = useState<"aberto" | "fechado" | null>(null);
  const [porTime, setPorTime] = useState("");
  const [jogadores, setJogadores] = useState("");
  const mod = modalidades.find((m) => m.id === modalidadeId);
  const porTimeEfetivo = Number(porTime) || mod?.jogadoresPorTime || null;
  const sugestao = porTimeEfetivo && mod?.timesEmQuadra ? porTimeEfetivo * mod.timesEmQuadra : null;
  const [erro, setErro] = useState<string>();
  const [enviando, setEnviando] = useState(false);

  function avancar(e: React.FormEvent) {
    e.preventDefault();
    setErro(undefined);
    if (passo === 1 && !nome.trim()) return setErro("Dê um nome ao grupo.");
    if (passo === 2 && joga === null) return setErro("Responda se você também vai jogar.");
    if (passo === 2 && acesso === null) return setErro("Escolha quem pode entrar no grupo.");
    if (passo < 3) return setPasso(passo + 1);
    criar();
  }

  async function criar() {
    if (horaFim <= horaInicio) return setErro("O fim precisa ser depois do início.");
    setEnviando(true);
    const r = await enviar("/api/org/grupos", "POST", { nome, modalidadeId, joga, quadra, endereco, cep, diaSemana, horaInicio, horaFim, repetir, acesso, jogadoresPorTime: porTime, jogadoresPorJogo: jogadores });
    if (!r.ok) {
      setEnviando(false);
      return setErro(r.erro);
    }
    router.replace(`/org/grupos/${r.dados?.id}`);
  }

  return (
    <form onSubmit={avancar} className="space-y-5">
      <p className="text-sm font-medium text-texto-2">Passo {passo} de 3</p>

      {passo === 1 && (
        <>
          <h1 className="text-2xl font-bold tracking-tight">Seu grupo</h1>
          <Campo rotulo="Nome do grupo" placeholder="Vôlei de quarta" value={nome} maxLength={80} onChange={(e) => setNome(e.target.value)} autoFocus />
          <Selecao rotulo="Esporte" value={modalidadeId} onChange={(e) => setModalidadeId(e.target.value)}>
            {modalidades.map((m) => (
              <option key={m.id} value={m.id}>{m.nome}</option>
            ))}
          </Selecao>
          <div className="grid grid-cols-2 gap-3">
            <Campo rotulo="Jogadores por time" inputMode="numeric" placeholder={mod?.jogadoresPorTime ? `Padrão: ${mod.jogadoresPorTime}` : ""} value={porTime}
              onChange={(e) => setPorTime(e.target.value.replace(/\D/g, "").slice(0, 2))} />
            <Campo rotulo="Jogadores por jogo" inputMode="numeric" placeholder={sugestao ? `Sugestão: ${sugestao}` : "Sem limite"} value={jogadores}
              onChange={(e) => setJogadores(e.target.value.replace(/\D/g, "").slice(0, 3))} />
          </div>
          <p className="-mt-2 text-xs text-texto-2">
            {sugestao ? `${mod?.nome}: ${mod?.timesEmQuadra} times de ${porTimeEfetivo} em quadra = ${sugestao}. ` : ""}
            Jogadores por jogo define as vagas disponíveis. Em branco = sem limite.
          </p>
        </>
      )}

      {passo === 2 && (
        <>
          <h1 className="text-2xl font-bold tracking-tight">Como o grupo funciona</h1>
          <p className="text-sm font-medium text-texto-2">Você também vai jogar?</p>
          <div className="grid grid-cols-2 gap-3">
            {[{ v: true, t: "Sim" }, { v: false, t: "Não" }].map((o) => (
              <button
                key={o.t}
                type="button"
                onClick={() => setJoga(o.v)}
                aria-pressed={joga === o.v}
                className={`min-h-14 rounded-campo text-base font-semibold ${joga === o.v ? "bg-texto text-fundo" : "bg-superficie text-texto"}`}
              >
                {o.t}
              </button>
            ))}
          </div>
          <p className="pt-2 text-sm font-medium text-texto-2">Quem pode entrar no grupo?</p>
          <div className="space-y-3">
            {[
              { v: "fechado" as const, t: "Fechado", d: "Só entra quem recebeu o link, e você aprova cada entrada." },
              { v: "aberto" as const, t: "Aberto", d: "Qualquer pessoa com o link entra e já pode confirmar a vaga." },
            ].map((o) => (
              <button
                key={o.v}
                type="button"
                onClick={() => setAcesso(o.v)}
                aria-pressed={acesso === o.v}
                className={`block w-full rounded-campo p-4 text-left ${acesso === o.v ? "bg-texto text-fundo" : "bg-superficie text-texto"}`}
              >
                <span className="block text-base font-semibold">{o.t}</span>
                <span className={`block text-sm ${acesso === o.v ? "opacity-80" : "text-texto-2"}`}>{o.d}</span>
              </button>
            ))}
          </div>
        </>
      )}

      {passo === 3 && (
        <>
          <h1 className="text-2xl font-bold tracking-tight">Quadra e horário</h1>
          <Campo rotulo="Quadra" placeholder="Nome da quadra" value={quadra} maxLength={80} required onChange={(e) => setQuadra(e.target.value)} />
          <Campo
            rotulo="CEP da quadra"
            inputMode="numeric"
            placeholder="00000-000"
            value={cep}
            onChange={async (e) => {
              const d = e.target.value.replace(/\D/g, "").slice(0, 8);
              setCep(d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d);
              if (d.length !== 8) return setLocalCep(undefined);
              const r = await fetch(`/api/cep/${d}`).then((x) => x.json()).catch(() => null);
              setLocalCep(r?.cidade ? `${r.bairro ? `${r.bairro}, ` : ""}${r.cidade}/${r.uf}` : "CEP não encontrado");
            }}
          />
          {localCep && <p className="-mt-2 text-sm text-texto-2">{localCep}</p>}
          <Campo rotulo="Endereço (opcional)" value={endereco} maxLength={160} onChange={(e) => setEndereco(e.target.value)} />
          <Selecao rotulo="Dia da semana" value={diaSemana} onChange={(e) => setDiaSemana(Number(e.target.value))}>
            {DIAS.map((d, i) => (
              <option key={d} value={i}>{d}</option>
            ))}
          </Selecao>
          <div className="grid grid-cols-2 gap-3">
            <Campo rotulo="Início" type="time" value={horaInicio} required onChange={(e) => setHoraInicio(e.target.value)} />
            <Campo rotulo="Fim" type="time" value={horaFim} required onChange={(e) => setHoraFim(e.target.value)} />
          </div>
          <div>
            <span className="mb-1.5 block text-sm font-medium text-texto-2">Agendar os próximos?</span>
            <div className="grid grid-cols-2 gap-3">
              {[{ v: true, t: `Toda ${DIAS[diaSemana].toLowerCase()}` }, { v: false, t: "Só o próximo" }].map((o) => (
                <button
                  key={String(o.v)}
                  type="button"
                  aria-pressed={repetir === o.v}
                  onClick={() => setRepetir(o.v)}
                  className={`min-h-12 rounded-campo px-2 text-sm font-semibold ${repetir === o.v ? "bg-texto text-fundo" : "bg-superficie text-texto"}`}
                >
                  {o.t}
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      <Erro>{erro}</Erro>
      <div className="space-y-3 pt-2">
        <Botao type="submit" disabled={enviando}>{passo < 3 ? "Continuar" : enviando ? "Criando..." : "Criar grupo"}</Botao>
        {passo > 1 && (
          <Botao type="button" variante="secundario" onClick={() => { setErro(undefined); setPasso(passo - 1); }}>Voltar</Botao>
        )}
      </div>
    </form>
  );
}
