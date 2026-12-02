// Datas e horários sempre no horário de Brasília.
export const FUSO = "America/Sao_Paulo";
const DIAS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

export function nomeDia(diaSemana: number) {
  return DIAS[diaSemana];
}

export function hojeBrasilia(): { data: string; hora: string } {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hour12: false,
  }).formatToParts(new Date());
  const p = (t: string) => partes.find((x) => x.type === t)?.value ?? "";
  return { data: `${p("year")}-${p("month")}-${p("day")}`, hora: `${p("hour") === "24" ? "00" : p("hour")}:${p("minute")}` };
}

export function somarDias(data: string, dias: number): string {
  const d = new Date(data + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

export function diaDaSemana(data: string): number {
  return new Date(data + "T12:00:00Z").getUTCDay();
}

// "20:00:00" -> "20h"; "20:30:00" -> "20h30"
export function hora(h: string): string {
  const [hh, mm] = h.split(":");
  return `${Number(hh)}h${mm && mm !== "00" ? mm : ""}`;
}

// "2026-12-09" -> "Quarta, 9/12"
export function dataCurta(data: string): string {
  const [, m, d] = data.split("-");
  return `${nomeDia(diaDaSemana(data))}, ${Number(d)}/${Number(m)}`;
}

export function faixaHorario(inicio: string, fim: string): string {
  return `${hora(inicio)} às ${hora(fim)}`;
}
