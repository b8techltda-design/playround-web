import { Bloco, LinkBotao, Topo } from "@/components/ui";

export default function NaoEncontrado() {
  return (
    <main>
      <Topo />
      <Bloco>
        <p className="font-semibold">Link não encontrado</p>
        <p className="mt-1 text-sm text-texto-2">Confira se o link está completo ou peça um novo para a organização.</p>
      </Bloco>
      <div className="mt-6"><LinkBotao href="/" variante="secundario">Ir para o início</LinkBotao></div>
    </main>
  );
}
