import "server-only";

/** O envio por WhatsApp está ligado (token e número da WhatsApp Cloud API definidos). */
export const whatsappConfigurado = () => Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);

/** Parâmetros de template não aceitam quebra de linha, tab nem 4+ espaços seguidos (regra da Meta). */
const limpar = (s: string) => s.replace(/[\n\t]+/g, " · ").replace(/ {4,}/g, " ").trim().slice(0, 1000) || "-";

/**
 * Envia uma mensagem de template pela WhatsApp Cloud API (Meta).
 * Mensagens iniciadas pela empresa precisam de template aprovado no WhatsApp Manager
 * (ver README: "resumo_diario" e "alerta", em pt_BR, com variáveis {{1}}, {{2}}...).
 * Sem WHATSAPP_TOKEN/WHATSAPP_PHONE_NUMBER_ID (desenvolvimento), a mensagem só aparece no terminal.
 *
 * `para`: só dígitos, com DDI e DDD (5511999998888).
 */
export async function enviarWhatsapp({
  para,
  template,
  parametros,
}: {
  para: string;
  template: "resumo" | "alerta";
  parametros: string[];
}): Promise<void> {
  const nome =
    template === "resumo"
      ? process.env.WHATSAPP_TEMPLATE_RESUMO || "resumo_diario"
      : process.env.WHATSAPP_TEMPLATE_ALERTA || "alerta";
  const valores = parametros.map(limpar);
  if (!whatsappConfigurado()) {
    console.info(`\n[whatsapp] Para: ${para}\n[whatsapp] Template: ${nome}\n${valores.map((v, i) => `{{${i + 1}}} ${v}`).join("\n")}\n`);
    return;
  }
  const versao = process.env.WHATSAPP_API_VERSAO || "v21.0";
  const r = await fetch(`https://graph.facebook.com/${versao}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to: para,
      type: "template",
      template: {
        name: nome,
        language: { code: process.env.WHATSAPP_IDIOMA || "pt_BR" },
        components: [{ type: "body", parameters: valores.map((text) => ({ type: "text", text })) }],
      },
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!r.ok) throw new Error(`WhatsApp recusou o envio (${r.status}): ${(await r.text()).slice(0, 300)}`);
}
