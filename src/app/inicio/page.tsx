import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { pessoaDaSessao } from "@/lib/sessao";
import { buscarPessoa } from "@/lib/pessoas";
import { proximosJogos } from "@/lib/jogos";
import { pedidosDaPessoa } from "@/lib/grupos";
import { ROTULO_STATUS } from "@/lib/encontros";
import { dataCurta, faixaHorario } from "@/lib/datas";
import { Bloco, LinkBotao, Status, Topo } from "@/components/ui";
import { BotaoSair } from "@/components/BotaoSair";
import { RespostaJogador } from "@/components/RespostaJogador";
import Link from "next/link";
import { OpcoesGrupo } from "@/components/OpcoesGrupo";
import { PertoDeVoce } from "@/components/PertoDeVoce";

export const metadata: Metadata = { title: "Próximo jogo" };
export const dynamic = "force-dynamic";

// "Próximo jogo": só leitura nesta etapa (confirmação de presença vem no Comando 02).
export default async function Inicio() {
  const pessoaId = await pessoaDaSessao();
  const pessoa = pessoaId ? await buscarPessoa(pessoaId) : null;
  if (!pessoa) redirect("/");
  const [jogos, aguardando] = await Promise.all([proximosJogos(pessoa.id), pedidosDaPessoa(pessoa.id)]);
  const organiza = jogos.some((j) => j.papel === "organizacao");
  return (
    <main>
      <Topo><BotaoSair /></Topo>
      <p className="text-texto-2">Olá, {pessoa.nome.split(" ")[0]}</p>
      <h1 className="mb-6 mt-1 text-2xl font-bold tracking-tight">Próximo jogo</h1>
      {aguardando.map((g) => (
        <Bloco key={g.id} className="mb-3">
          <p className="text-sm font-medium text-texto-2">{g.nome}</p>
          <p className="mt-1 font-semibold text-pendente">Aguardando aprovação</p>
          <p className="text-sm text-texto-2">A organização precisa aprovar sua entrada. Depois disso os jogos aparecem aqui.</p>
        </Bloco>
      ))}
      {jogos.length === 0 && aguardando.length === 0 && <Bloco><p className="text-texto-2">Você ainda não participa de nenhum grupo.</p></Bloco>}
      <ul className="space-y-3">
        {jogos.map(({ grupo, encontro, resposta, prazoAberto, confirmados }) => (
          <li key={grupo.id}>
            <Bloco>
              <p className="text-sm font-medium text-texto-2">{grupo.nome}</p>
              {encontro ? (
                <>
                  <p className="mt-1 text-xl font-bold">{dataCurta(encontro.data)}</p>
                  <p className="text-lg">{faixaHorario(encontro.hora_inicio, encontro.hora_fim)}</p>
                  {encontro.local && <p className="text-texto-2">{encontro.local.nome}</p>}
                  <div className="mt-2"><Status status={encontro.status} rotulo={ROTULO_STATUS[encontro.status]} /></div>
                  {encontro.status === "cancelado" && encontro.motivo_cancelamento && (
                    <p className="mt-1 text-sm">Motivo: {encontro.motivo_cancelamento}</p>
                  )}
                  {encontro.status !== "cancelado" && (
                    <div className="mt-4 space-y-3">
                      <RespostaJogador token={encontro.token_link} resposta={resposta} prazoAberto={prazoAberto} />
                      <Link href={`/e/${encontro.token_link}`} className="flex min-h-10 items-center justify-between text-sm font-medium text-texto-2">
                        <span>{confirmados} {confirmados === 1 ? "confirmado" : "confirmados"} · ver lista</span>
                        <span aria-hidden>›</span>
                      </Link>
                    </div>
                  )}
                </>
              ) : (
                <p className="mt-1 text-texto-2">Nenhum encontro agendado.</p>
              )}
            </Bloco>
          </li>
        ))}
      </ul>
      {jogos.some((j) => j.papel !== "organizacao") && (
        <details className="mt-8">
          <summary className="cursor-pointer py-2 text-sm font-medium text-texto-2">Sair de um grupo</summary>
          <div className="mt-3 space-y-6">
            {jogos.filter((j) => j.papel !== "organizacao").map(({ grupo }) => (
              <div key={grupo.id}>
                <p className="mb-2 text-sm font-semibold">{grupo.nome}</p>
                <OpcoesGrupo grupoId={grupo.id} nome={grupo.nome} podeExcluir={false} destino="/inicio" />
              </div>
            ))}
          </div>
        </details>
      )}
      {organiza && <div className="mt-3"><LinkBotao href="/org" variante="secundario">Gestão do grupo</LinkBotao></div>}
      <PertoDeVoce />
    </main>
  );
}
