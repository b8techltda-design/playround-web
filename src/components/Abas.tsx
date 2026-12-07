import Link from "next/link";

// Abas por etapa de decisão (links, funcionam sem JavaScript e mantêm a aba na URL).
export function Abas({ abas, ativa, base }: { abas: { id: string; rotulo: string; contador?: number }[]; ativa: string; base: string }) {
  return (
    <nav className="sticky top-0 z-10 -mx-5 mb-5 bg-fundo px-5 pb-3 pt-2" aria-label="Seções">
      <div className="grid gap-1 rounded-campo bg-superficie p-1" style={{ gridTemplateColumns: `repeat(${abas.length}, minmax(0, 1fr))` }}>
        {abas.map((a) => (
          <Link
            key={a.id}
            href={`${base}?aba=${a.id}`}
            replace
            scroll={false}
            aria-current={a.id === ativa ? "page" : undefined}
            className={`flex min-h-11 items-center justify-center gap-1 rounded-[6px] px-1 text-sm font-semibold ${a.id === ativa ? "bg-fundo text-texto" : "text-texto-2"}`}
          >
            {a.rotulo}
            {a.contador ? <span className="text-xs font-semibold text-pendente">{a.contador}</span> : null}
          </Link>
        ))}
      </div>
    </nav>
  );
}
