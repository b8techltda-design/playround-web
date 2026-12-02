// Logs sem dados pessoais em texto aberto: celular e e-mail sempre mascarados.
export function mascararCelular(celular?: string | null): string {
  if (!celular) return "-";
  return celular.slice(0, 3) + "*".repeat(Math.max(0, celular.length - 5)) + celular.slice(-2);
}

export function mascararEmail(email?: string | null): string {
  if (!email) return "-";
  const [u, d] = email.split("@");
  return (u?.[0] ?? "") + "***@" + (d ?? "");
}

const RE_EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const RE_CEL = /\+?\d[\d\s().-]{8,}\d/g;

function limpar(v: unknown): unknown {
  if (typeof v === "string") {
    return v.replace(RE_EMAIL, (m) => mascararEmail(m)).replace(RE_CEL, (m) => mascararCelular(m.replace(/\D/g, "")));
  }
  if (v instanceof Error) return limpar(v.message);
  if (v && typeof v === "object") {
    try {
      return limpar(JSON.stringify(v));
    } catch {
      return "[objeto]";
    }
  }
  return v;
}

export const log = {
  info: (msg: string, ...dados: unknown[]) => console.log("[playround]", msg, ...dados.map(limpar)),
  erro: (msg: string, ...dados: unknown[]) => console.error("[playround]", msg, ...dados.map(limpar)),
};
