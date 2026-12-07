import Link from "next/link";
import { dataCurta, faixaHorario } from "@/lib/datas";
import { reais } from "@/lib/dinheiro";

export type Vaga = {
  token: string; grupo: string; modalidade: string; data: string; horaInicio: string; horaFim: string;
  quadra: string; bairro: string | null; restantes: number; valorCentavos: number; mesmoBairro: boolean;
};
export type GrupoVaga = {
  convite: string; grupo: string; modalidade: string; quadra: string; bairro: string | null;
  quando: string | null; restantes: number; estimativaMensalCentavos: number | null; mesmoBairro: boolean;
};

// Vagas perto da pessoa, organizadas por esporte: jogos (avulso) e grupos (fixo).
export function ListaVagas({ vagas, grupos, limite }: { vagas: Vaga[]; grupos: GrupoVaga[]; limite?: number }) {
  const esportes = [...new Set([...vagas.map((v) => v.modalidade), ...grupos.map((g) => g.modalidade)])].sort((a, b) => a.localeCompare(b, "pt-BR"));
  if (!esportes.length) return null;
  return (
    <div className="space-y-8">
      {esportes.map((esp) => {
        const js = vagas.filter((v) => v.modalidade === esp).slice(0, limite);
        const gs = grupos.filter((g) => g.modalidade === esp).slice(0, limite);
        return (
          <section key={esp}>
            <h3 className="mb-3 border-b border-linha pb-2 text-lg font-bold">{esp}</h3>
            {js.length > 0 && (
              <>
                <p className="mb-2 text-sm font-semibold text-texto-2">Jogos com vaga · jogar como avulso</p>
                <ul className="mb-5 space-y-3">
                  {js.map((v) => (
                    <li key={v.token}>
                      <Link href={`/e/${v.token}`} className="block rounded-bloco bg-superficie p-4">
                        <div className="flex items-start justify-between gap-3">
                          <p className="min-w-0 truncate font-semibold">{v.grupo}</p>
                          <span className="shrink-0 text-sm font-semibold">{v.restantes} {v.restantes === 1 ? "vaga" : "vagas"}</span>
                        </div>
                        <p className="mt-1 font-bold">{dataCurta(v.data)} · {faixaHorario(v.horaInicio, v.horaFim)}</p>
                        <p className="text-sm text-texto-2">{v.quadra}{v.bairro ? ` · ${v.bairro}` : ""}{v.mesmoBairro ? " · no seu bairro" : ""}</p>
                        <div className="mt-2 flex items-center justify-between text-sm">
                          <span>{v.valorCentavos ? `${reais(v.valorCentavos)} por jogo` : "Gratuito"}</span>
                          <span className="font-semibold">Quero jogar ›</span>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {gs.length > 0 && (
              <>
                <p className="mb-2 text-sm font-semibold text-texto-2">Grupos com vaga · entrar como fixo</p>
                <ul className="space-y-3">
                  {gs.map((g) => (
                    <li key={g.convite}>
                      <Link href={`/convite/${g.convite}`} className="block rounded-bloco bg-superficie p-4">
                        <div className="flex items-start justify-between gap-3">
                          <p className="min-w-0 truncate font-semibold">{g.grupo}</p>
                          <span className="shrink-0 text-sm font-semibold">{g.restantes} {g.restantes === 1 ? "vaga" : "vagas"}</span>
                        </div>
                        {g.quando && <p className="mt-1 font-bold">{g.quando}</p>}
                        <p className="text-sm text-texto-2">{g.quadra}{g.bairro ? ` · ${g.bairro}` : ""}{g.mesmoBairro ? " · no seu bairro" : ""}</p>
                        <div className="mt-2 flex items-center justify-between text-sm">
                          <span>{g.estimativaMensalCentavos ? `cerca de ${reais(g.estimativaMensalCentavos)} por mês` : "Valor com a organização"}</span>
                          <span className="font-semibold">Quero entrar ›</span>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        );
      })}
    </div>
  );
}
