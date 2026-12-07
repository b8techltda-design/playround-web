import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirOrgPagina } from "@/lib/paginaOrg";
import { grupoPorId } from "@/lib/grupos";
import { mesDe, pendentesDoGrupo, resumoDoMes, somarMeses } from "@/lib/financeiro";
import { hojeBrasilia } from "@/lib/datas";
import { reais } from "@/lib/dinheiro";
import { AcoesFinanceiro } from "@/components/AcoesFinanceiro";
import { SemAcesso } from "@/components/SemAcesso";
import { Bloco, LinkBotao, Topo } from "@/components/ui";

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const nomeMes = (mes: string) => `${MESES[Number(mes.slice(5, 7)) - 1]} de ${mes.slice(0, 4)}`;
const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const curta = (d: string) => `${Number(d.slice(8, 10))}/${Number(d.slice(5, 7))}`;

function Linha({ rotulo, valor, forte, sinal }: { rotulo: string; valor: string; forte?: boolean; sinal?: string }) {
  return (
    <div className={`flex items-baseline justify-between gap-3 py-2 ${forte ? "font-bold" : ""}`}>
      <span className={forte ? "" : "text-texto-2"}>{rotulo}</span>
      <span className="shrink-0 whitespace-nowrap">{sinal}{valor}</span>
    </div>
  );
}

export default async function Financeiro({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ mes?: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { permitido } = await exigirOrgPagina(id);
  if (!permitido) return <SemAcesso />;
  const grupo = await grupoPorId(id);
  if (!grupo) notFound();
  const q = (await searchParams).mes;
  const mes = q && /^\d{4}-(0[1-9]|1[0-2])$/.test(q) ? `${q}-01` : mesDe(hojeBrasilia().data);
  const [r, pendentes] = await Promise.all([resumoDoMes(id, mes), pendentesDoGrupo(id)]);
  const proximo = nomeMes(somarMeses(mes, 1));

  const mensagem = [
    `${grupo.nome} · ${nomeMes(mes)}`,
    `Quadra: ${reais(r.custoQuadraCentavos)}`,
    r.creditoAnteriorCentavos ? `Desconto (avulsos do mês anterior): -${reais(Math.min(r.creditoAnteriorCentavos, r.custoQuadraCentavos))}` : null,
    `Valor por fixo: ${reais(r.valorPorPessoaCentavos)} (${r.pessoasNaDivisao.length} pessoas)`,
    r.arrecadadoAvulsosCentavos ? `Avulsos pagos neste mês: ${reais(r.arrecadadoAvulsosCentavos)}, desconto em ${proximo}` : null,
  ].filter(Boolean).join("\n");

  return (
    <main>
      <Topo voltar={`/org/grupos/${id}`} />
      <p className="text-sm font-medium text-texto-2">{grupo.nome}</p>
      <h1 className="mt-1 text-2xl font-bold tracking-tight">Financeiro</h1>

      <div className="mt-4 flex items-center justify-between rounded-bloco bg-superficie">
        <Link href={`?mes=${somarMeses(mes, -1).slice(0, 7)}`} className="px-4 py-3 text-lg text-texto-2" aria-label="Mês anterior">‹</Link>
        <p className="font-semibold">{maiuscula(nomeMes(mes))}{r.fechado ? " · fechado" : ""}</p>
        <Link href={`?mes=${somarMeses(mes, 1).slice(0, 7)}`} className="px-4 py-3 text-lg text-texto-2" aria-label="Próximo mês">›</Link>
      </div>

      {r.faltaValorQuadra && (
        <Bloco className="mt-4">
          <p className="font-semibold text-pendente">Falta o valor mensal de uma quadra</p>
          <p className="mt-1 text-sm text-texto-2">Sem ele a conta sai errada.</p>
          <div className="mt-3"><LinkBotao href={`/org/grupos/${id}/configuracoes`} variante="secundario" className="bg-fundo">Informar valores</LinkBotao></div>
        </Bloco>
      )}

      <section className="mt-4 rounded-bloco bg-superficie px-4 py-2">
        <h2 className="pt-2 font-bold">Divisão dos fixos</h2>
        <div className="divide-y divide-linha">
          <Linha rotulo={`Quadra${r.quadras.length > 1 ? "s" : ""}${r.quadras.length ? ` (${r.quadras.map((x) => x.nome).join(", ")})` : ""}`} valor={reais(r.custoQuadraCentavos)} />
          <Linha rotulo="Crédito dos avulsos do mês anterior" valor={reais(Math.min(r.creditoAnteriorCentavos, r.custoQuadraCentavos))} sinal="− " />
          <Linha rotulo="A dividir" valor={reais(r.aDividirCentavos)} />
          <Linha rotulo={`Pessoas na divisão`} valor={String(r.pessoasNaDivisao.length)} />
          <Linha rotulo="Valor por pessoa" valor={reais(r.valorPorPessoaCentavos)} forte />
        </div>
      </section>

      <section className="mt-4 rounded-bloco bg-superficie px-4 py-2">
        <h2 className="pt-2 font-bold">Avulsos deste mês</h2>
        <div className="divide-y divide-linha">
          {r.pagamentos.map((p) => (
            <Linha key={p.encontroId + p.pessoaId} rotulo={`${p.nome} · jogo de ${curta(p.data)}`} valor={reais(p.valorCentavos)} />
          ))}
          <Linha rotulo="Total pago" valor={reais(r.arrecadadoAvulsosCentavos)} forte />
          {r.creditoAnteriorCentavos > r.custoQuadraCentavos && (
            <Linha rotulo="Sobra do crédito anterior" valor={reais(r.creditoAnteriorCentavos - r.custoQuadraCentavos)} sinal="+ " />
          )}
          <Linha rotulo={`Crédito para ${proximo}`} valor={reais(r.creditoParaProximoCentavos)} forte />
        </div>
      </section>

      <section className="mt-4">
        <h2 className="mb-2 flex items-baseline justify-between text-lg font-bold">
          <span>Avulsos pendentes</span>
          <span className="text-sm font-semibold text-pendente">{reais(pendentes.reduce((s, p) => s + p.valorCentavos, 0))}</span>
        </h2>
        {pendentes.length === 0 ? (
          <p className="rounded-bloco bg-superficie p-4 text-sm text-texto-2">Ninguém devendo.</p>
        ) : (
          <ul className="divide-y divide-linha rounded-bloco bg-superficie">
            {pendentes.map((p) => (
              <li key={p.encontroId + p.pessoaId}>
                <Link href={`/org/encontros/${p.encontroId}`} className="flex min-h-12 items-center justify-between gap-3 px-4 py-2">
                  <span>{p.nome} <span className="text-texto-2">· jogo de {curta(p.data)}</span></span>
                  <span className="font-semibold text-pendente">{reais(p.valorCentavos)} ›</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2 text-xs text-texto-2">Para marcar como pago, abra o jogo e toque no valor do avulso.</p>
      </section>

      <details className="mt-4">
        <summary className="cursor-pointer py-2 text-sm font-medium text-texto-2">Quem está na divisão ({r.pessoasNaDivisao.length})</summary>
        <p className="mt-1 text-sm">{r.pessoasNaDivisao.map((p) => p.nome).join(", ") || "Ninguém."}</p>
      </details>

      <div className="mt-6">
        <AcoesFinanceiro grupoId={id} mes={mes} fechado={r.fechado} mensagem={mensagem} />
      </div>
      <div className="mt-3">
        <LinkBotao href={`/org/grupos/${id}/configuracoes`} variante="secundario">Valores do grupo</LinkBotao>
      </div>
    </main>
  );
}
