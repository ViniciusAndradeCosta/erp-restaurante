import { NextResponse } from "next/server";
import { processarNotificacoes } from "@/modules/notificacoes/envio";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Agendador das notificações (resumo diário e alertas). Chame a cada 15 minutos
 * com o cabeçalho "Authorization: Bearer <CRON_SECRET>" (Vercel Cron faz isso sozinho; ver vercel.json).
 * Em desenvolvimento funciona sem segredo e aceita ?restaurante=<id> para rodar um só.
 */
export async function GET(req: Request) {
  const segredo = process.env.CRON_SECRET;
  const producao = process.env.NODE_ENV === "production";
  if (producao && !segredo) return NextResponse.json({ erro: "Defina CRON_SECRET" }, { status: 500 });
  if (segredo && req.headers.get("authorization") !== `Bearer ${segredo}`) {
    return NextResponse.json({ erro: "Não autorizado" }, { status: 401 });
  }
  const restauranteId = producao ? undefined : new URL(req.url).searchParams.get("restaurante") || undefined;
  const relatorio = await processarNotificacoes({ restauranteId });
  return NextResponse.json(relatorio);
}
