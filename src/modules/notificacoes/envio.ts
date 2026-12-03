import "server-only";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { FUSO, chaveDia, somarDiasChave } from "@/lib/datas";
import { enviarEmail } from "@/lib/email";
import { enviarPush } from "@/lib/push";
import { enviarWhatsapp } from "@/lib/whatsapp";
import { reais } from "@/lib/formato";
import { temRecurso } from "@/modules/planos/recursos";
import { alertasAtivos, emailResumo, resumoDoDia, urlApp, whatsappResumo, type Alerta } from "./conteudo";

export type Canal = "EMAIL" | "CELULAR" | "WHATSAPP";

/** Configuração padrão de quem ainda não abriu a aba Notificações. */
export const CONFIG_PADRAO = {
  resumoDiario: true,
  horaResumo: 23,
  alertas: true,
  porEmail: true,
  noCelular: true,
  porWhatsapp: false,
  emails: [] as string[],
  whatsapps: [] as string[],
};
export type ConfigNotif = typeof CONFIG_PADRAO;

/** No máximo isto de alertas por canal a cada rodada (o resto sai na próxima, sem enxurrada). */
const ALERTAS_POR_RODADA = 5;

const fmtHora = new Intl.DateTimeFormat("en-US", { timeZone: FUSO, hour: "numeric", hourCycle: "h23" });
export const horaLocal = (agora: Date) => Number(fmtHora.format(agora)) % 24;

/** Dia que o resumo cobre: com o horário antes do meio-dia, é o resumo do dia anterior. */
export const diaDoResumo = (agora: Date, hora: number) => (hora < 12 ? somarDiasChave(chaveDia(agora), -1) : chaveDia(agora));

/** Canais liberados pelo plano e ligados na configuração. */
export function canaisAtivos(recursos: readonly string[], c: ConfigNotif) {
  const basico = temRecurso(recursos, "alertas_celular");
  return {
    EMAIL: basico && c.porEmail,
    CELULAR: basico && c.noCelular,
    WHATSAPP: temRecurso(recursos, "whatsapp") && c.porWhatsapp && c.whatsapps.length > 0,
  } satisfies Record<Canal, boolean>;
}

/** Marca o envio antes de enviar: com duas rodadas ao mesmo tempo, só uma ganha (índice único). */
async function reivindicar(restauranteId: string, chave: string, canal: Canal) {
  try {
    const r = await db.notificacaoEnviada.create({ data: { restauranteId, chave, canal }, select: { id: true } });
    return r.id;
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return null;
    throw e;
  }
}

async function registrarFalha(id: string, e: unknown) {
  await db.notificacaoEnviada.update({ where: { id }, data: { ok: false, detalhe: String((e as Error)?.message ?? e).slice(0, 500) } });
}

type Destinos = { emails: string[]; whatsapps: string[] };

async function enviarResumoPor(canal: Canal, restauranteId: string, recursos: readonly string[], dia: string, d: Destinos) {
  const r = await resumoDoDia(restauranteId, dia, recursos);
  if (canal === "EMAIL") {
    const e = emailResumo(r);
    await enviarEmail({ para: d.emails, assunto: e.assunto, texto: e.texto, html: e.html });
  } else if (canal === "CELULAR") {
    await enviarPush(restauranteId, {
      titulo: `Resumo do dia · ${r.restaurante}`,
      corpo: `Faturamento ${reais(r.faturamento)} em ${r.pedidos} ${r.pedidos === 1 ? "pedido" : "pedidos"}`,
      url: "/app",
      tag: `resumo-${dia}`,
    });
  } else {
    const parametros = whatsappResumo(r);
    for (const para of d.whatsapps) await enviarWhatsapp({ para, template: "resumo", parametros });
  }
}

async function enviarAlertaPor(canal: Canal, restauranteId: string, restaurante: string, a: Alerta, d: Destinos) {
  if (canal === "CELULAR") {
    await enviarPush(restauranteId, { titulo: a.titulo, corpo: a.corpo, url: a.url, tag: a.chave });
  } else if (canal === "WHATSAPP") {
    // Template "alerta": {{1}} restaurante, {{2}} título, {{3}} detalhe, {{4}} link.
    for (const para of d.whatsapps) {
      await enviarWhatsapp({ para, template: "alerta", parametros: [restaurante, a.titulo, a.corpo, urlApp(a.url)] });
    }
  }
}

/**
 * Uma rodada do agendador (rota /api/cron/notificacoes, a cada 15 min).
 * Envia o resumo diário depois da hora escolhida e os alertas novos. Cada aviso sai uma vez por canal
 * (tabela NotificacaoEnviada). Restaurantes de demonstração e assinaturas vencidas ficam de fora.
 */
export async function processarNotificacoes({ agora = new Date(), restauranteId }: { agora?: Date; restauranteId?: string } = {}) {
  const restaurantes = await db.restaurante.findMany({
    where: {
      ...(restauranteId ? { id: restauranteId } : {}),
      demo: false,
      assinatura: { OR: [{ status: "ATIVA" }, { status: "TRIAL", fimTrial: { gt: agora } }] },
    },
    select: {
      id: true,
      nome: true,
      configNotificacao: true,
      assinatura: { select: { plano: { select: { recursos: true } } } },
      usuarios: { where: { ativo: true, papel: { in: ["DONO", "GERENTE"] } }, select: { email: true, papel: true } },
      _count: { select: { inscricoesPush: true } },
    },
  });

  const relatorio = { restaurantes: restaurantes.length, enviados: 0, falhas: 0 };
  const hora = horaLocal(agora);

  for (const r of restaurantes) {
    const recursos = r.assinatura?.plano.recursos ?? [];
    const c: ConfigNotif = r.configNotificacao ?? CONFIG_PADRAO;
    const canais = canaisAtivos(recursos, c);
    // Sem aparelho inscrito, não há para quem mandar no celular.
    if (!r._count.inscricoesPush) canais.CELULAR = false;
    if (!canais.EMAIL && !canais.CELULAR && !canais.WHATSAPP) continue;
    const destinos: Destinos = {
      emails: c.emails.length ? c.emails : r.usuarios.filter((u) => u.papel === "DONO").map((u) => u.email),
      whatsapps: c.whatsapps,
    };

    const tentar = async (chave: string, canal: Canal, enviar: () => Promise<unknown>) => {
      const id = await reivindicar(r.id, chave, canal);
      if (!id) return;
      try {
        await enviar();
        relatorio.enviados++;
      } catch (e) {
        relatorio.falhas++;
        await registrarFalha(id, e);
      }
    };

    // Resumo diário: a partir da hora escolhida (antes do meio-dia, cobre o dia anterior).
    if (c.resumoDiario && hora >= c.horaResumo) {
      const dia = diaDoResumo(agora, c.horaResumo);
      for (const canal of (["EMAIL", "CELULAR", "WHATSAPP"] as const).filter((k) => canais[k])) {
        if (canal === "EMAIL" && !destinos.emails.length) continue;
        await tentar(`resumo:${dia}`, canal, () => enviarResumoPor(canal, r.id, recursos, dia, destinos));
      }
    }

    // Alertas: celular e WhatsApp (o e-mail fica só com o resumo, para não lotar a caixa de entrada).
    if (c.alertas && (canais.CELULAR || canais.WHATSAPP)) {
      const alertas = await alertasAtivos(r.id, recursos, agora);
      for (const canal of (["CELULAR", "WHATSAPP"] as const).filter((k) => canais[k])) {
        const ja = new Set(
          (
            await db.notificacaoEnviada.findMany({
              where: { restauranteId: r.id, canal, chave: { in: alertas.map((a) => a.chave) } },
              select: { chave: true },
            })
          ).map((n) => n.chave),
        );
        for (const a of alertas.filter((x) => !ja.has(x.chave)).slice(0, ALERTAS_POR_RODADA)) {
          await tentar(a.chave, canal, () => enviarAlertaPor(canal, r.id, r.nome, a, destinos));
        }
      }
    }
  }
  return relatorio;
}

/**
 * "Enviar teste agora" das configurações: manda o resumo de hoje e um alerta de exemplo pelos canais ligados,
 * sem registrar (não impede o envio de verdade mais tarde).
 */
export async function enviarTeste(restauranteId: string, recursos: readonly string[], c: ConfigNotif, emailDono: string) {
  const canais = canaisAtivos(recursos, c);
  const destinos: Destinos = { emails: c.emails.length ? c.emails : [emailDono], whatsapps: c.whatsapps };
  const dia = chaveDia();
  const enviados: Canal[] = [];
  const erros: string[] = [];
  const restaurante = (await db.restaurante.findUnique({ where: { id: restauranteId }, select: { nome: true } }))?.nome ?? "";
  const exemplo: Alerta = { chave: "teste", titulo: "Teste de alerta", corpo: "Se chegou, os alertas estão funcionando.", url: "/app" };
  for (const canal of (["EMAIL", "CELULAR", "WHATSAPP"] as const).filter((k) => canais[k])) {
    try {
      await enviarResumoPor(canal, restauranteId, recursos, dia, destinos);
      if (canal !== "EMAIL") await enviarAlertaPor(canal, restauranteId, restaurante, exemplo, destinos);
      enviados.push(canal);
    } catch (e) {
      erros.push(`${canal}: ${(e as Error).message}`);
    }
  }
  return { enviados, erros };
}
