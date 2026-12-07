import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { grupoPorConvite } from "@/lib/grupos";
import { FormAcesso } from "@/components/FormAcesso";
import { Titulo, Topo } from "@/components/ui";

type P = { params: Promise<{ token: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const g = await grupoPorConvite((await params).token);
  if (!g) return { title: "Convite" };
  const titulo = `Convite: ${g.nome}`;
  const descricao = "Entre no grupo pelo PlayRound. Só nome e celular.";
  return { title: titulo, description: descricao, openGraph: { title: titulo, description: descricao } };
}

export default async function Convite({ params }: P) {
  const { token } = await params;
  const g = await grupoPorConvite(token);
  if (!g) notFound();
  return (
    <main>
      <Topo />
      <Titulo sub={`Você foi convidado para o grupo ${g.nome}.${g.acesso === "fechado" ? " A organização aprova sua entrada." : ""}`}>Entrar no grupo</Titulo>
      <FormAcesso endpoint={`/api/convite/${token}`} destino="/inicio" botao="Entrar no grupo" />
    </main>
  );
}
