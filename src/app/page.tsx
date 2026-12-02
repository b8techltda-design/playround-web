import { redirect } from "next/navigation";
import { LinkBotao, Marca } from "@/components/ui";
import { pessoaDaSessao } from "@/lib/sessao";
import { organizadorAtual } from "@/lib/organizacao";

export const dynamic = "force-dynamic";

// Página inicial pública. Quem já está identificado vai direto para o app.
export default async function Home() {
  if (await organizadorAtual().catch(() => null)) redirect("/org");
  if (await pessoaDaSessao()) redirect("/inicio");
  return (
    <main className="flex min-h-[85dvh] flex-col justify-center">
      <Marca className="text-5xl" />
      <p className="mt-4 max-w-xs text-lg leading-snug text-texto-2">Seu jogo da semana, organizado do convite ao ranking.</p>
      <div className="mt-10">
        <LinkBotao href="/entrar">Entrar como organizador</LinkBotao>
      </div>
    </main>
  );
}
