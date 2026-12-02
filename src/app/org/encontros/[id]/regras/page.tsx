import { notFound } from "next/navigation";
import { exigirOrgPagina } from "@/lib/paginaOrg";
import { encontroPorId } from "@/lib/encontros";
import { regrasEfetivas } from "@/lib/regras";
import { dataCurta, faixaHorario } from "@/lib/datas";
import { SemAcesso } from "@/components/SemAcesso";
import { Topo } from "@/components/ui";

const ORIGEM: Record<string, string> = { oficial: "oficial", grupo: "grupo", encontro: "encontro" };
const COR: Record<string, string> = { oficial: "text-texto-2", grupo: "text-texto", encontro: "text-pendente" };

// Diagnóstico interno: a regra efetiva do encontro, com a origem de cada valor.
export default async function Diagnostico({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const enc = await encontroPorId(id);
  if (!enc) notFound();
  const { permitido } = await exigirOrgPagina(enc.grupo_id);
  if (!permitido) return <SemAcesso />;
  const regras = Object.values(await regrasEfetivas(enc));
  return (
    <main>
      <Topo voltar={`/org/grupos/${enc.grupo_id}`} />
      <p className="text-sm font-medium text-texto-2">Diagnóstico · {enc.grupo.nome}</p>
      <h1 className="mt-1 text-2xl font-bold tracking-tight">Regras do encontro</h1>
      <p className="mt-1 text-texto-2">{dataCurta(enc.data)} · {faixaHorario(enc.hora_inicio, enc.hora_fim)}</p>
      <p className="mt-4 text-sm text-texto-2">Ordem: oficial, depois grupo, depois encontro. Vale a mais específica.</p>
      <ul className="mt-4 divide-y divide-linha rounded-bloco bg-superficie">
        {regras.map((r) => (
          <li key={r.chave} className="flex items-start justify-between gap-3 px-4 py-3">
            <div className="min-w-0">
              <p className="text-sm text-texto-2">{r.rotulo}</p>
              <p className="font-semibold">{r.texto}</p>
            </div>
            <span className={`shrink-0 pt-0.5 text-sm font-semibold ${COR[r.origem]}`}>{ORIGEM[r.origem]}</span>
          </li>
        ))}
      </ul>
    </main>
  );
}
