import "server-only";
import webpush from "web-push";
import { db } from "./db";

/** Chave pública VAPID (o navegador precisa dela para inscrever o aparelho). */
export const chavePublicaPush = () => process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || process.env.VAPID_PUBLIC_KEY || "";

/** Web Push ligado: par de chaves VAPID definido (gere com `npx web-push generate-vapid-keys`). */
export const pushConfigurado = () => Boolean(chavePublicaPush() && process.env.VAPID_PRIVATE_KEY);

let configurado = false;
function configurar() {
  if (configurado) return;
  webpush.setVapidDetails(
    process.env.VAPID_ASSUNTO || "mailto:contato@comandaerp.com.br",
    chavePublicaPush(),
    process.env.VAPID_PRIVATE_KEY!,
  );
  configurado = true;
}

export type MensagemPush = { titulo: string; corpo: string; url?: string; tag?: string };

/**
 * Envia a notificação para todos os aparelhos inscritos do restaurante.
 * Inscrição vencida (o navegador responde 404/410) é apagada. Devolve quantos aparelhos receberam.
 * Sem as chaves VAPID (desenvolvimento), a mensagem só aparece no terminal.
 */
export async function enviarPush(restauranteId: string, m: MensagemPush): Promise<number> {
  const inscricoes = await db.inscricaoPush.findMany({ where: { restauranteId } });
  if (!inscricoes.length) return 0;
  if (!pushConfigurado()) {
    console.info(`\n[push] ${inscricoes.length} aparelho(s)\n[push] ${m.titulo}\n${m.corpo}\n`);
    return inscricoes.length;
  }
  configurar();
  const carga = JSON.stringify({ titulo: m.titulo, corpo: m.corpo, url: m.url ?? "/app", tag: m.tag });
  let entregues = 0;
  await Promise.all(
    inscricoes.map(async (i) => {
      try {
        await webpush.sendNotification({ endpoint: i.endpoint, keys: { p256dh: i.p256dh, auth: i.auth } }, carga, { TTL: 6 * 3600 });
        entregues++;
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) await db.inscricaoPush.delete({ where: { id: i.id } }).catch(() => {});
        else console.error("[push] falha no envio", status, (e as Error).message);
      }
    }),
  );
  return entregues;
}
