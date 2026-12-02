"use client";
import { useRouter } from "next/navigation";
import { enviar } from "./enviar";

export function BotaoSair() {
  const router = useRouter();
  return (
    <button
      type="button"
      className="py-2 pl-3 text-sm font-medium text-texto-2"
      onClick={async () => {
        await enviar("/api/sair", "POST");
        router.replace("/");
        router.refresh();
      }}
    >
      Sair
    </button>
  );
}
