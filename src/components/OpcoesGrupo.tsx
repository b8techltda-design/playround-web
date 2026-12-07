"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Botao, Campo, Erro } from "./ui";
import { enviar } from "./enviar";

// Sair do grupo (qualquer membro) e excluir o grupo (só organização).
export function OpcoesGrupo({ grupoId, nome, podeExcluir, destino = "/org" }: { grupoId: string; nome: string; podeExcluir: boolean; destino?: string }) {
  const router = useRouter();
  const [modo, setModo] = useState<"nada" | "sair" | "excluir">("nada");
  const [confirmacao, setConfirmacao] = useState("");
  const [erro, setErro] = useState<string>();
  const [enviando, setEnviando] = useState(false);

  async function executar(url: string, metodo: "POST" | "DELETE", corpo?: unknown) {
    setErro(undefined);
    setEnviando(true);
    const r = await fetch(url, { method: metodo, headers: { "content-type": "application/json" }, body: corpo ? JSON.stringify(corpo) : undefined })
      .then(async (x) => ({ ok: x.ok, dados: await x.json().catch(() => ({})) }))
      .catch(() => ({ ok: false, dados: { erro: "Sem conexão. Tente de novo." } }));
    setEnviando(false);
    if (!r.ok) return setErro(r.dados.erro ?? "Algo deu errado.");
    router.replace(destino);
    router.refresh();
  }

  return (
    <div className="space-y-3">
      {modo === "nada" && (
        <>
          <Botao type="button" variante="secundario" onClick={() => { setErro(undefined); setModo("sair"); }}>Sair do grupo</Botao>
          {podeExcluir && (
            <Botao type="button" variante="secundario" className="!text-erro" onClick={() => { setErro(undefined); setModo("excluir"); }}>Excluir grupo</Botao>
          )}
        </>
      )}

      {modo === "sair" && (
        <div className="space-y-3 rounded-bloco bg-superficie p-4">
          <p className="font-semibold">Sair de {nome}?</p>
          <p className="text-sm text-texto-2">Você deixa de ver os jogos deste grupo. Para voltar, precisa de um novo convite.</p>
          <Erro>{erro}</Erro>
          <Botao type="button" disabled={enviando} onClick={() => executar(`/api/grupos/${grupoId}/sair`, "POST")}>Sair do grupo</Botao>
          <Botao type="button" variante="secundario" className="bg-fundo" onClick={() => setModo("nada")}>Desistir</Botao>
        </div>
      )}

      {modo === "excluir" && (
        <form
          className="space-y-3 rounded-bloco bg-superficie p-4"
          onSubmit={(e) => { e.preventDefault(); executar(`/api/org/grupos/${grupoId}`, "DELETE", { confirmacao }); }}
        >
          <p className="font-semibold text-erro">Excluir {nome}?</p>
          <p className="text-sm text-texto-2">Apaga o grupo para todos: jogos, agenda, quadras, membros e respostas. Não dá para desfazer.</p>
          <Campo rotulo={`Digite "${nome}" para confirmar`} value={confirmacao} onChange={(e) => setConfirmacao(e.target.value)} className="bg-fundo" autoComplete="off" />
          <Erro>{erro}</Erro>
          <Botao type="submit" disabled={enviando || confirmacao.trim().toLocaleLowerCase("pt-BR") !== nome.trim().toLocaleLowerCase("pt-BR")}>Excluir grupo</Botao>
          <Botao type="button" variante="secundario" className="bg-fundo" onClick={() => { setModo("nada"); setConfirmacao(""); }}>Desistir</Botao>
        </form>
      )}
    </div>
  );
}
