import "server-only";
import { db } from "@/lib/db";
import { emailConfigurado } from "@/lib/email";
import { chavePublicaPush, pushConfigurado } from "@/lib/push";
import { whatsappConfigurado } from "@/lib/whatsapp";
import { CONFIG_PADRAO } from "./envio";

/** Aba Notificações das configurações. */
export async function dadosNotificacoes(restauranteId: string, usuarioId: string) {
  const [config, aparelhos, envios, dono, restaurante] = await Promise.all([
    db.configNotificacao.findUnique({ where: { restauranteId } }),
    db.inscricaoPush.findMany({
      where: { restauranteId },
      select: { id: true, endpoint: true, aparelho: true, criadoEm: true, usuario: { select: { id: true, nome: true } } },
      orderBy: { criadoEm: "desc" },
    }),
    db.notificacaoEnviada.findMany({
      where: { restauranteId },
      select: { id: true, chave: true, canal: true, ok: true, enviadoEm: true },
      orderBy: { enviadoEm: "desc" },
      take: 6,
    }),
    db.usuario.findFirst({ where: { restauranteId, papel: "DONO", ativo: true }, select: { email: true }, orderBy: { criadoEm: "asc" } }),
    db.restaurante.findUnique({ where: { id: restauranteId }, select: { demo: true } }),
  ]);
  const c = config ?? CONFIG_PADRAO;
  return {
    config: {
      resumoDiario: c.resumoDiario,
      horaResumo: c.horaResumo,
      alertas: c.alertas,
      porEmail: c.porEmail,
      noCelular: c.noCelular,
      porWhatsapp: c.porWhatsapp,
      emails: c.emails,
      whatsapps: c.whatsapps,
    },
    emailDono: dono && !dono.email.endsWith("@demo.invalid") ? dono.email : null,
    demo: restaurante?.demo ?? false,
    aparelhos: aparelhos.map((a) => ({
      id: a.id,
      endpoint: a.endpoint,
      aparelho: a.aparelho,
      criadoEm: a.criadoEm.toISOString(),
      usuario: a.usuario.nome,
      meu: a.usuario.id === usuarioId,
    })),
    envios: envios.map((e) => ({ ...e, enviadoEm: e.enviadoEm.toISOString() })),
    /** O que a plataforma já ligou no servidor (sem isso, as mensagens só aparecem no terminal). */
    servicos: { email: emailConfigurado(), celular: pushConfigurado(), whatsapp: whatsappConfigurado() },
    chavePublica: chavePublicaPush(),
  };
}

export type DadosNotificacoes = Awaited<ReturnType<typeof dadosNotificacoes>>;
