import { NextResponse } from "next/server";
import { authClient } from "@/lib/supabase/auth";
import { encerrarSessao } from "@/lib/sessao";

export async function POST() {
  const sb = await authClient();
  await sb.auth.signOut();
  await encerrarSessao();
  return NextResponse.json({ ok: true });
}
