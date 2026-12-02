import { NextResponse } from "next/server";
import { authClient } from "@/lib/supabase/auth";
import { corpoJson, erro, rota, texto } from "@/lib/api";
import { log, mascararEmail } from "@/lib/log";
import { urlDoSite } from "@/lib/site";

// Envia o link mágico (Supabase Auth + SMTP do Resend, válido por 15 minutos).
export const POST = rota(async (req: Request) => {
  const corpo = await corpoJson(req);
  const email = texto(corpo.email, 200).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return erro(400, "Informe um e-mail válido.");
  const sb = await authClient();
  const { error } = await sb.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${urlDoSite()}/auth/confirmar`, shouldCreateUser: true },
  });
  if (error) {
    log.erro("falha ao enviar link mágico", mascararEmail(email), error.message);
    return erro(error.status === 429 ? 429 : 500, error.status === 429
      ? "Muitos pedidos. Aguarde um minuto e tente de novo."
      : "Não foi possível enviar o link agora.");
  }
  log.info("link mágico enviado", mascararEmail(email));
  return NextResponse.json({ ok: true });
});
