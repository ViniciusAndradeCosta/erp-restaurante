import "server-only";

type Email = { para: string | string[]; assunto: string; texto: string; html?: string };

/** O envio de e-mail está ligado (RESEND_API_KEY definida). Sem ela, as mensagens vão para o terminal. */
export const emailConfigurado = () => Boolean(process.env.RESEND_API_KEY);

/**
 * Ponto único de envio de e-mail, pelo Resend (https://resend.com).
 * Para ligar: RESEND_API_KEY e EMAIL_REMETENTE ("Comanda ERP <avisos@seudominio.com.br>", domínio verificado no Resend).
 * Sem a chave (desenvolvimento), a mensagem só aparece no terminal.
 * Lança erro quando o provedor recusa o envio.
 */
export async function enviarEmail({ para, assunto, texto, html }: Email): Promise<void> {
  const destinos = Array.isArray(para) ? para : [para];
  const chave = process.env.RESEND_API_KEY;
  if (!chave) {
    console.info(`\n[email] Para: ${destinos.join(", ")}\n[email] Assunto: ${assunto}\n${texto}\n`);
    return;
  }
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${chave}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.EMAIL_REMETENTE || "Comanda ERP <onboarding@resend.dev>",
      to: destinos,
      subject: assunto,
      text: texto,
      ...(html ? { html } : {}),
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!r.ok) throw new Error(`E-mail recusado pelo provedor (${r.status}): ${(await r.text()).slice(0, 300)}`);
}
