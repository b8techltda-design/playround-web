"use client";
import { useState } from "react";
import { Botao } from "./ui";
import { compartilhar, linkWhatsApp, vibrar } from "@/lib/dispositivo";

// Compartilhamento manual: abre o WhatsApp com o texto pronto (a pessoa escolhe
// o grupo e envia) ou o menu de compartilhar do aparelho. Nada é enviado sozinho.
export function BotaoCompartilhar({ titulo, texto, url, rotulo = "Outras formas de compartilhar" }: { titulo: string; texto?: string; url: string; rotulo?: string }) {
  const [aviso, setAviso] = useState<string>();
  const mensagem = `${texto ?? titulo}\n${url}`;
  return (
    <div className="space-y-2">
      <a
        href={linkWhatsApp(mensagem)}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => vibrar(20)}
        className="inline-flex min-h-12 w-full items-center justify-center rounded-campo bg-acao px-4 text-base font-semibold text-white"
      >
        Enviar no WhatsApp
      </a>
      <Botao
        variante="secundario"
        type="button"
        onClick={async () => {
          const r = await compartilhar({ titulo, texto, url });
          vibrar(20);
          setAviso(r === "copiado" ? "Link copiado." : r === "manual" ? "Copie o link abaixo." : undefined);
        }}
      >
        {rotulo}
      </Botao>
      {aviso && <p className="text-sm text-texto-2">{aviso}</p>}
      <p className="break-all rounded-campo bg-superficie px-3 py-2 text-xs text-texto-2 select-all">{url}</p>
    </div>
  );
}
