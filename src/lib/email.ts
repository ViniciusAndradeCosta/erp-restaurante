import "server-only";

type Email = { para: string; assunto: string; texto: string };

/**
 * Ponto único de envio de e-mail.
 * Ainda não há provedor configurado: em desenvolvimento a mensagem vai para o
 * terminal. Para produção, conecte aqui o provedor (Resend, SES, SMTP...).
 */
export async function enviarEmail({ para, assunto, texto }: Email): Promise<void> {
  console.info(`\n[email] Para: ${para}\n[email] Assunto: ${assunto}\n${texto}\n`);
}
