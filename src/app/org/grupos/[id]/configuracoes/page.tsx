import { notFound } from "next/navigation";
import { exigirOrgPagina } from "@/lib/paginaOrg";
import { grupoPorId } from "@/lib/grupos";
import { db } from "@/lib/supabase/admin";
import { sugestaoJogadores, vagasFixasDoGrupo } from "@/lib/vagas";
import { combinarRegras } from "@/lib/regras-core";
import { ConfiguracoesGrupo } from "@/components/ConfiguracoesGrupo";
import { SemAcesso } from "@/components/SemAcesso";
import { Topo } from "@/components/ui";

export default async function Configuracoes({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { permitido } = await exigirOrgPagina(id);
  if (!permitido) return <SemAcesso />;
  const grupo = await grupoPorId(id);
  if (!grupo) notFound();
  const [{ data: g }, { data: locais }] = await Promise.all([
    db().from("grupo").select("regras_personalizadas").eq("id", id).single(),
    db().from("local").select("id,nome,valor_mensal_centavos,cep,bairro,cidade,uf").eq("grupo_id", id).order("nome"),
  ]);
  const fixas = await vagasFixasDoGrupo(id, g?.regras_personalizadas ?? null);
  // Sugestão pelo esporte com a personalização do grupo (sem ajuste de jogo).
  const { data: mod } = await db().from("grupo").select("modalidade:modalidade_id(regras_oficiais)").eq("id", id).single();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sugestao = sugestaoJogadores(combinarRegras((mod as any)?.modalidade?.regras_oficiais, g?.regras_personalizadas, null));
  return (
    <main>
      <Topo voltar={`/org/grupos/${id}`} />
      <p className="text-sm font-medium text-texto-2">{grupo.nome}</p>
      <h1 className="mb-6 mt-1 text-2xl font-bold tracking-tight">Valores e vagas</h1>
      <ConfiguracoesGrupo
        grupoId={id}
        valorAvulsoCentavos={Number(g?.regras_personalizadas?.valor_avulso_centavos ?? 0)}
        jogadoresPorJogo={typeof g?.regras_personalizadas?.jogadores_por_jogo === "number" ? g.regras_personalizadas.jogadores_por_jogo : null}
        sugestao={sugestao}
        esporte={grupo.modalidade?.nome ?? "o esporte"}
        limiteFixos={fixas.limite}
        fixosAtuais={fixas.ocupadas}
        acesso={grupo.acesso}
        quadras={(locais ?? []).map((l) => ({
          id: l.id, nome: l.nome, valorMensalCentavos: l.valor_mensal_centavos, cep: l.cep,
          local: l.cidade ? `${l.bairro ? `${l.bairro}, ` : ""}${l.cidade}/${l.uf}` : null,
        }))}
      />
    </main>
  );
}
