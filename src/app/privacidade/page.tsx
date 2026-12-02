import type { Metadata } from "next";
import { Titulo, Topo } from "@/components/ui";

export const metadata: Metadata = { title: "Política de Privacidade" };

export default function Privacidade() {
  return (
    <main>
      <Topo voltar="/" />
      <Titulo>Política de Privacidade</Titulo>
      <p className="text-texto-2">
        Política de Privacidade em elaboração. Dúvidas:{" "}
        <a className="font-semibold text-texto underline" href="mailto:playround26@gmail.com">playround26@gmail.com</a>
      </p>
    </main>
  );
}
