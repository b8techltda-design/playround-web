import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

export function Marca({ className = "text-2xl" }: { className?: string }) {
  return (
    <span className={`font-extrabold tracking-tight ${className}`}>
      <span className="text-texto">Play</span>
      <span className="text-texto-2">Round</span>
    </span>
  );
}

export function Bloco({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-bloco bg-superficie p-4 ${className}`}>{children}</div>;
}

const baseBotao =
  "inline-flex min-h-12 w-full items-center justify-center rounded-campo px-4 text-base font-semibold disabled:opacity-60";

export function Botao({ variante = "principal", className = "", ...p }: ComponentProps<"button"> & { variante?: "principal" | "secundario" }) {
  const estilo = variante === "principal" ? "bg-acao text-white" : "bg-superficie text-texto";
  return <button className={`${baseBotao} ${estilo} ${className}`} {...p} />;
}

export function LinkBotao({ variante = "principal", className = "", ...p }: ComponentProps<typeof Link> & { variante?: "principal" | "secundario" }) {
  const estilo = variante === "principal" ? "bg-acao text-white" : "bg-superficie text-texto";
  return <Link className={`${baseBotao} ${estilo} ${className}`} {...p} />;
}

export function Campo({ rotulo, className = "", ...p }: ComponentProps<"input"> & { rotulo: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-texto-2">{rotulo}</span>
      <input
        className={`min-h-12 w-full rounded-campo bg-superficie px-3.5 text-base text-texto outline-none placeholder:text-texto-2 focus:ring-2 focus:ring-linha ${className}`}
        {...p}
      />
    </label>
  );
}

export function Selecao({ rotulo, children, ...p }: ComponentProps<"select"> & { rotulo: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-texto-2">{rotulo}</span>
      <select className="min-h-12 w-full rounded-campo bg-superficie px-3 text-base text-texto outline-none focus:ring-2 focus:ring-linha" {...p}>
        {children}
      </select>
    </label>
  );
}

export function Erro({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return <p role="alert" className="text-sm font-medium text-erro">{children}</p>;
}

export function Titulo({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <header className="mb-6">
      <h1 className="text-2xl font-bold tracking-tight">{children}</h1>
      {sub && <p className="mt-1 text-texto-2">{sub}</p>}
    </header>
  );
}

export function Topo({ voltar, children }: { voltar?: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex min-h-10 items-center justify-between">
      {voltar ? (
        <Link href={voltar} className="-ml-1 py-2 pr-3 text-sm font-medium text-texto-2">
          ‹ Voltar
        </Link>
      ) : (
        <Marca className="text-lg" />
      )}
      {children}
    </div>
  );
}

const COR_STATUS: Record<string, string> = {
  agendado: "text-texto-2",
  aberto: "text-pendente",
  em_quadra: "text-texto",
  encerrado: "text-texto-2",
  cancelado: "text-erro",
};

export function Status({ status, rotulo }: { status: string; rotulo: string }) {
  return <span className={`text-sm font-semibold ${COR_STATUS[status] ?? "text-texto-2"}`}>{rotulo}</span>;
}
