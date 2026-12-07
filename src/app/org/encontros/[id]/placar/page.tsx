import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { exigirOrgPagina } from "@/lib/paginaOrg";
import { encontroPorId } from "@/lib/encontros";
import { Placar } from "@/components/Placar";
import { SemAcesso } from "@/components/SemAcesso";

export const metadata: Metadata = { title: "Placar" };

export default async function PaginaPlacar({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const enc = await encontroPorId(id);
  if (!enc) notFound();
  const { permitido } = await exigirOrgPagina(enc.grupo_id);
  if (!permitido) return <SemAcesso />;
  return <Placar encontroId={id} voltar={`/org/encontros/${id}?aba=times`} />;
}
