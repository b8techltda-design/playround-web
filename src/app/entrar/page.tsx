import type { Metadata } from "next";
import { FormLinkMagico } from "@/components/FormLinkMagico";
import { Erro, Titulo, Topo } from "@/components/ui";

export const metadata: Metadata = { title: "Entrar como organizador" };

export default async function Entrar({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams;
  return (
    <main>
      <Topo voltar="/" />
      <Titulo sub="Você recebe um link de acesso no e-mail. Sem senha.">Entrar como organizador</Titulo>
      {erro === "link" && <div className="mb-4"><Erro>O link expirou ou já foi usado. Peça um novo.</Erro></div>}
      <FormLinkMagico />
    </main>
  );
}
