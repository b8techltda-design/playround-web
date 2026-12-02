import { previa } from "@/lib/imagens";
import { encontroPorToken } from "@/lib/encontros";
import { dataCurta, faixaHorario } from "@/lib/datas";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "PlayRound";

export default async function Imagem({ params }: { params: Promise<{ token: string }> }) {
  const e = await encontroPorToken((await params).token);
  if (!e) return previa();
  const quando = `${dataCurta(e.data)} · ${faixaHorario(e.hora_inicio, e.hora_fim)}`;
  return previa(e.grupo.nome, e.status === "cancelado" ? `Cancelado · ${quando}` : quando);
}
