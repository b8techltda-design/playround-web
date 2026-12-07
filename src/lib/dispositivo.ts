"use client";
// Camada única de recursos do aparelho. Hoje usa as APIs do navegador; no app
// nativo (Capacitor) basta trocar a implementação aqui. Toda função tem
// alternativa quando o recurso não existe e nunca lança erro.

export function vibrar(padrao: number | number[] = 30): boolean {
  try {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) return navigator.vibrate(padrao);
  } catch {}
  return false;
}

type Trava = { liberar: () => Promise<void>; suportado: boolean };

// Mantém a tela acesa (ex.: placar). Sem suporte, devolve suportado = false.
export async function manterTelaAcesa(): Promise<Trava> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const wl = (navigator as any).wakeLock;
    if (wl?.request) {
      const sentinela = await wl.request("screen");
      return { suportado: true, liberar: async () => { try { await sentinela.release(); } catch {} } };
    }
  } catch {}
  return { suportado: false, liberar: async () => {} };
}

export type ResultadoCompartilhar = "compartilhado" | "copiado" | "manual";

// Compartilha pelo menu do aparelho; sem suporte, copia o link; em último caso, o usuário copia à mão.
export async function compartilhar(dados: { titulo: string; texto?: string; url: string }): Promise<ResultadoCompartilhar> {
  try {
    if (navigator.share) {
      await navigator.share({ title: dados.titulo, text: dados.texto, url: dados.url });
      return "compartilhado";
    }
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return "compartilhado";
  }
  try {
    await navigator.clipboard.writeText(dados.url);
    return "copiado";
  } catch {}
  return "manual";
}

// Link que abre o WhatsApp com a mensagem pronta. Nada é enviado sozinho:
// a pessoa escolhe a conversa e toca em enviar.
export function linkWhatsApp(mensagem: string): string {
  return `https://wa.me/?text=${encodeURIComponent(mensagem)}`;
}

// Localização aproximada do aparelho. Null se não houver suporte, se a pessoa negar
// ou se demorar. No app nativo, trocar por @capacitor/geolocation aqui.
export function obterLocalizacao(): Promise<{ lat: number; lon: number } | null> {
  return new Promise((resolve) => {
    try {
      if (typeof navigator === "undefined" || !navigator.geolocation) return resolve(null);
      navigator.geolocation.getCurrentPosition(
        (p) => resolve({ lat: p.coords.latitude, lon: p.coords.longitude }),
        () => resolve(null),
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 10 * 60 * 1000 },
      );
    } catch {
      resolve(null);
    }
  });
}
