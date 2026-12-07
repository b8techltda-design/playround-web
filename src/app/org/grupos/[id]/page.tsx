import { notFound } from "next/navigation";
import { exigirOrgPagina } from "@/lib/paginaOrg";
import { grupoPorId, membrosDoGrupo, pedidosPendentes } from "@/lib/grupos";
import { PedidosEntrada } from "@/components/PedidosEntrada";
import { AcessoGrupo } from "@/components/AcessoGrupo";
import { JogadoresGrupo } from "@/components/JogadoresGrupo";
import { vagasFixasDoGrupo } from "@/lib/vagas";
import { garantirEncontros, listarAgendas, listarEncontros, ROTULO_STATUS } from "@/lib/encontros";
import { dataCurta, faixaHorario, hojeBrasilia, nomeDia } from "@/lib/datas";
import { urlDoSite } from "@/lib/site";
import { resumoDosEncontros, textoResumo } from "@/lib/presencas";
import { db } from "@/lib/supabase/admin";
import { EncontroAgenda } from "@/components/EncontroAgenda";
import { BotaoCompartilhar } from "@/components/BotaoCompartilhar";
import { NovoJogo } from "@/components/NovoJogo";
import { Repeticoes } from "@/components/Repeticoes";
import { OpcoesGrupo } from "@/components/OpcoesGrupo";
import { SemAcesso } from "@/components/SemAcesso";
import { Bloco, LinkBotao, Topo } from "@/components/ui";
import { Abas } from "@/components/Abas";
import { pendentesDoGrupo } from "@/lib/financeiro";
import { reais } from "@/lib/dinheiro";

type Aba = "jogos" | "pessoas" | "dinheiro" | "ajustes";

export default async function Agenda({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ aba?: string }> }) {
  const { id } = await params;
  const q = (await searchParams).aba;
  const aba: Aba = q === "pessoas" || q === "convidar" ? "pessoas" : q === "dinheiro" || q === "ajustes" ? q : "jogos";
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { permitido } = await exigirOrgPagina(id);
  if (!permitido) return <SemAcesso />;
  const grupo = await grupoPorId(id);
  if (!grupo) notFound();
  await garantirEncontros(id);
  const [encontros, agendas, { data: locais }] = await Promise.all([
    listarEncontros(id),
    listarAgendas(id),
    db().from("local").select("id,nome").eq("grupo_id", id).order("nome"),
  ]);
  const resumos = await resumoDosEncontros(encontros.map((e) => e.id));
  const proximo = encontros.find((e) => e.status !== "cancelado");
  const site = urlDoSite();
  const ativa = agendas.find((a) => a.ativa);

  const { data: cfg } = await db().from("grupo").select("regras_personalizadas, modalidade:modalidade_id(nome, regras_oficiais)").eq("id", id).single();
  const rp = (cfg?.regras_personalizadas ?? {}) as Record<string, unknown>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ro = ((cfg?.modalidade as any)?.regras_oficiais ?? {}) as Record<string, unknown>;
  const n = (v: unknown) => (typeof v === "number" && v > 0 ? v : null);
  const porJogo = n(rp.jogadores_por_jogo);
  const fixas = await vagasFixasDoGrupo(id, rp);
  const [pendentes, pedidos, membros] = await Promise.all([
    aba === "dinheiro" ? pendentesDoGrupo(id) : Promise.resolve([]),
    pedidosPendentes(id),
    aba === "pessoas" ? membrosDoGrupo(id) : Promise.resolve([]),
  ]);

  return (
    <main>
      <Topo voltar="/org" />
      <p className="text-sm font-medium text-texto-2">{grupo.modalidade?.nome}{grupo.homologacao ? " · homologação" : ""}</p>
      <h1 className="mb-4 mt-1 text-2xl font-bold tracking-tight">{grupo.nome}</h1>

      <Abas
        base={`/org/grupos/${id}`}
        ativa={aba}
        abas={[
          { id: "jogos", rotulo: "Jogos" },
          { id: "pessoas", rotulo: "Pessoas", contador: pedidos.length || undefined },
          { id: "dinheiro", rotulo: "Dinheiro" },
          { id: "ajustes", rotulo: "Ajustes" },
        ]}
      />

      {aba === "jogos" && (
        <>
          <a href={`/org/grupos/${id}?aba=ajustes#jogadores`} className="mb-3 flex min-h-12 items-center justify-between rounded-bloco bg-superficie px-4 py-3">
            <span>
              <span className="font-semibold">{porJogo ? `${porJogo} jogadores por jogo` : "Jogadores por jogo: sem limite"}</span>
              <span className="block text-xs text-texto-2">{porJogo ? "Define as vagas de cada jogo" : "Defina para saber quantas vagas sobram"}</span>
            </span>
            <span className="text-sm font-semibold text-texto-2">Alterar ›</span>
          </a>
          <NovoJogo
            grupoId={id}
            locais={locais ?? []}
            hoje={hojeBrasilia().data}
            padrao={ativa ? { horaInicio: ativa.hora_inicio.slice(0, 5), horaFim: ativa.hora_fim.slice(0, 5) } : undefined}
          />
          <h2 className="mb-1 mt-6 text-lg font-bold">Próximas 8 semanas</h2>
          <p className="mb-3 text-sm text-texto-2">Toque num jogo para ver a lista e conferir quem chegou.</p>
          {encontros.length === 0 && (
            <p className="rounded-bloco bg-superficie p-4 text-sm text-texto-2">Nenhum jogo agendado. Toque em "Novo jogo".</p>
          )}
          <ul className="space-y-3">
            {encontros.map((e) => (
              <EncontroAgenda
                key={e.id}
                id={e.id}
                dataTexto={dataCurta(e.data)}
                horario={faixaHorario(e.hora_inicio, e.hora_fim)}
                horaInicio={e.hora_inicio}
                horaFim={e.hora_fim}
                local={e.local?.nome ?? null}
                status={e.status}
                statusRotulo={ROTULO_STATUS[e.status]}
                motivo={e.motivo_cancelamento}
                abrir
                comecar={e.id === proximo?.id}
                resumo={e.status === "cancelado" ? undefined : `${e.agenda_id ? "" : "Jogo avulso · "}${textoResumo(resumos.get(e.id))}`}
              />
            ))}
          </ul>
        </>
      )}

      {aba === "jogos" && pedidos.length > 0 && (
        <a href={`/org/grupos/${id}?aba=pessoas`} className="mb-4 flex min-h-12 items-center justify-between rounded-bloco bg-superficie px-4 py-3">
          <span className="font-semibold">{pedidos.length} {pedidos.length === 1 ? "pedido" : "pedidos"} de entrada</span>
          <span className="text-sm font-semibold text-pendente">Ver ›</span>
        </a>
      )}
      {aba === "pessoas" && (
        <div className="space-y-6">
          {pedidos.length > 0 && (
            <section>
              <h2 className="mb-1 text-lg font-bold">Pedidos de entrada</h2>
              <p className="mb-3 text-sm text-texto-2">Grupo fechado: aprove quem pode participar.</p>
              <PedidosEntrada grupoId={id} pedidos={pedidos} />
            </section>
          )}
          {proximo && (
            <section className="rounded-bloco bg-superficie p-4">
              <p className="font-semibold">Lista do próximo jogo</p>
              <p className="mb-3 text-sm text-texto-2">{dataCurta(proximo.data)} · {faixaHorario(proximo.hora_inicio, proximo.hora_fim)}. Cada um responde vou ou não vou pelo link.</p>
              <BotaoCompartilhar
                titulo={grupo.nome}
                texto={`${grupo.nome} · ${dataCurta(proximo.data)} · ${faixaHorario(proximo.hora_inicio, proximo.hora_fim)}\nConfirme sua presença:`}
                url={`${site}/e/${proximo.token_link}`}
              />
            </section>
          )}
          <section className="rounded-bloco bg-superficie p-4">
            <p className="font-semibold">Convite para fixos</p>
            <p className="mb-3 text-sm text-texto-2">{grupo.acesso === "fechado" ? "Quem abrir este link pede para entrar como fixo; você aprova. Fixos dividem a quadra." : "Quem abrir este link entra no grupo como fixo e divide a quadra."}</p>
            <BotaoCompartilhar titulo={`Convite: ${grupo.nome}`} texto={`Entre no grupo ${grupo.nome} pelo PlayRound:`} url={`${site}/convite/${grupo.token_convite}`} />
          </section>
          <p className="text-sm text-texto-2">
            {grupo.acesso === "fechado"
              ? "Grupo fechado: quem abrir um desses links faz um pedido, e você aprova aqui."
              : "Grupo aberto: quem abrir o link de um jogo e confirmar entra como avulso."}
          </p>

          <section>
            <h2 className="mb-2 flex items-baseline justify-between text-lg font-bold">
              <span>Membros</span>
              <span className="text-sm font-semibold text-texto-2">{membros.length}</span>
            </h2>
            <ul className="divide-y divide-linha rounded-bloco bg-superficie">
              {membros.map((m) => (
                <li key={m.pessoaId} className="flex min-h-12 items-center justify-between gap-3 px-4 py-2">
                  <span className="truncate font-medium">{m.nome}</span>
                  <span className="shrink-0 text-xs text-texto-2">
                    {m.papel === "organizacao" ? (m.joga ? "Organização · joga" : "Organização") : m.papel === "fixo" ? "Fixo" : "Avulso"}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}

      {aba === "dinheiro" && (
        <div className="space-y-4">
          <Bloco>
            <p className="font-semibold">Financeiro do mês</p>
            <p className="mb-3 text-sm text-texto-2">Valor de cada fixo, crédito dos avulsos e fechamento do mês.</p>
            <LinkBotao href={`/org/grupos/${id}/financeiro`} variante="secundario" className="bg-fundo">Abrir financeiro</LinkBotao>
          </Bloco>
          <Bloco>
            <p className="flex items-baseline justify-between font-semibold">
              <span>Avulsos a receber</span>
              <span className={pendentes.length ? "text-pendente" : "text-texto-2"}>{reais(pendentes.reduce((s, p) => s + p.valorCentavos, 0))}</span>
            </p>
            <p className="text-sm text-texto-2">{pendentes.length ? `${pendentes.length} pagamento(s) pendente(s). Detalhes no financeiro.` : "Ninguém devendo."}</p>
          </Bloco>
          <Bloco>
            <p className="font-semibold">Valores, CEP e vagas</p>
            <p className="mb-3 text-sm text-texto-2">Valor do avulso por jogo e valor mensal de cada quadra.</p>
            <LinkBotao href={`/org/grupos/${id}/configuracoes`} variante="secundario" className="bg-fundo">Editar valores</LinkBotao>
          </Bloco>
        </div>
      )}

      {aba === "ajustes" && (
        <div>
          <h2 id="jogadores" className="mb-1 scroll-mt-24 text-lg font-bold">Jogadores</h2>
          <p className="mb-3 text-sm text-texto-2">Quantos jogadores participam de cada jogo.</p>
          <JogadoresGrupo
            grupoId={id}
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            esporte={(cfg?.modalidade as any)?.nome ?? "Esporte"}
            padraoPorTime={n(ro.jogadores_por_time)}
            timesEmQuadra={n(ro.times_em_quadra)}
            porTime={n(rp.jogadores_por_time)}
            porJogo={porJogo}
            limiteFixos={fixas.limite}
            fixosAtuais={fixas.ocupadas}
          />

          <h2 className="mb-1 mt-10 text-lg font-bold">Repetição semanal</h2>
          <p className="mb-3 text-sm text-texto-2">Jogos que entram sozinhos na agenda toda semana.</p>
          <Repeticoes
            itens={agendas.map((a) => ({
              id: a.id,
              texto: `Toda ${nomeDia(a.dia_semana).toLowerCase()}, ${faixaHorario(a.hora_inicio, a.hora_fim)}`,
              local: a.local?.nome ?? null,
              ativa: a.ativa,
            }))}
          />
          <h2 className="mb-1 mt-10 text-lg font-bold">Quem pode entrar</h2>
          <p className="mb-3 text-sm text-texto-2">Vale para os próximos pedidos. Quem já é do grupo continua.</p>
          <AcessoGrupo grupoId={id} acesso={grupo.acesso} />
          <h2 id="opcoes" className="mb-3 mt-10 scroll-mt-24 text-lg font-bold">Sair ou excluir</h2>
          <OpcoesGrupo grupoId={id} nome={grupo.nome} podeExcluir />
        </div>
      )}
    </main>
  );
}
