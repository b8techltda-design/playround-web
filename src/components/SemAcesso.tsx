import { Bloco, LinkBotao, Topo } from "./ui";

export function SemAcesso() {
  return (
    <main>
      <Topo voltar="/org" />
      <Bloco>
        <p className="font-semibold">Acesso restrito</p>
        <p className="mt-1 text-sm text-texto-2">Só a organização do grupo acessa esta área.</p>
      </Bloco>
      <div className="mt-6"><LinkBotao href="/" variante="secundario">Ir para o início</LinkBotao></div>
    </main>
  );
}
