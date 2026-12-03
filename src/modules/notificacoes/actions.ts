"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ErroNegocio, executar, validar } from "@/lib/acao";
import { db } from "@/lib/db";
import { chaveDia } from "@/lib/datas";
import { GESTAO } from "@/lib/papeis";
import { sucesso, type Resultado } from "@/lib/resultado";
import { exigirRecurso } from "@/modules/planos/acesso";
import { temRecurso } from "@/modules/planos/recursos";
import { alertasAtivos, emailResumo, linhasResumo, resumoDoDia } from "./conteudo";
import { CONFIG_PADRAO, enviarTeste } from "./envio";

const atualizar = () => revalidatePath("/app/configuracoes");
const ligado = z.preprocess((v) => v === "1" || v === "true" || v === "on", z.boolean());

/** Separa por vírgula, ponto e vírgula ou quebra de linha. */
const listaDe = (v: unknown) =>
  String(v ?? "")
    .split(/[\n,;]+/)
    .map((x) => x.trim())
    .filter(Boolean);

const schema = z.object({
  resumoDiario: ligado,
  horaResumo: z.coerce.number().int().min(0).max(23),
  alertas: ligado,
  porEmail: ligado,
  noCelular: ligado,
  porWhatsapp: ligado,
  emails: z
    .preprocess(listaDe, z.array(z.string().email("Confira os e-mails: algum está incompleto")).max(5, "Use até 5 e-mails"))
    .transform((l) => [...new Set(l.map((e) => e.toLowerCase()))]),
  whatsapps: z.preprocess(
    (v) =>
      listaDe(v).map((n) => {
        const d = n.replace(/\D/g, "");
        // Sem DDI (10 ou 11 dígitos com DDD): é Brasil.
        return d.length === 10 || d.length === 11 ? `55${d}` : d;
      }),
    z
      .array(z.string().regex(/^\d{12,15}$/, "Confira os números: use DDD e número, como (11) 99999-8888"))
      .max(3, "Use até 3 números"),
  ),
});

export async function salvarNotificacoes(form: FormData): Promise<Resultado> {
  return executar(async () => {
    const { restauranteId, plano } = await exigirRecurso("alertas_celular", GESTAO);
    const d = validar(schema, form);
    const whatsapp = temRecurso(plano.recursos, "whatsapp");
    if (d.porWhatsapp && !whatsapp) throw new ErroNegocio("O WhatsApp não faz parte do seu plano");
    if (d.porWhatsapp && !d.whatsapps.length) throw new ErroNegocio("Informe ao menos um número", { whatsapps: "Informe ao menos um número" });
    const dados = { ...d, whatsapps: whatsapp ? d.whatsapps : [] };
    await db.configNotificacao.upsert({ where: { restauranteId }, create: { restauranteId, ...dados }, update: dados });
    atualizar();
    return sucesso("Notificações salvas");
  });
}

const inscricao = z.object({
  endpoint: z.string().url().max(1000),
  p256dh: z.string().min(10).max(200),
  auth: z.string().min(8).max(100),
  aparelho: z.string().max(80).optional(),
});

/** Guarda o aparelho que aceitou receber alertas (o mesmo navegador só fica uma vez). */
export async function salvarInscricaoPush(form: FormData): Promise<Resultado> {
  return executar(async () => {
    const { restauranteId, usuarioId } = await exigirRecurso("alertas_celular", GESTAO);
    const d = validar(inscricao, form);
    await db.inscricaoPush.upsert({
      where: { endpoint: d.endpoint },
      create: { ...d, restauranteId, usuarioId },
      update: { ...d, restauranteId, usuarioId },
    });
    atualizar();
    return sucesso("Este aparelho vai receber os alertas");
  });
}

export async function removerInscricaoPush(form: FormData): Promise<Resultado> {
  return executar(async () => {
    const { restauranteId } = await exigirRecurso("alertas_celular", GESTAO);
    const id = String(form.get("id") ?? "");
    const endpoint = String(form.get("endpoint") ?? "");
    await db.inscricaoPush.deleteMany({ where: { restauranteId, ...(id ? { id } : { endpoint }) } });
    atualizar();
    return sucesso("Aparelho removido dos alertas");
  });
}

/** O que seria enviado agora: resumo de hoje e alertas em aberto (funciona também na demonstração). */
export async function previaNotificacoes() {
  const { restauranteId, plano } = await exigirRecurso("alertas_celular", GESTAO);
  const resumo = await resumoDoDia(restauranteId, chaveDia(), plano.recursos);
  const alertas = await alertasAtivos(restauranteId, plano.recursos);
  return { assunto: emailResumo(resumo).assunto, linhas: linhasResumo(resumo), alertas: alertas.slice(0, 8), totalAlertas: alertas.length };
}

export async function enviarTesteNotificacoes(): Promise<Resultado> {
  return executar(async () => {
    const { restauranteId, usuarioId, plano } = await exigirRecurso("alertas_celular", GESTAO);
    const [restaurante, config, usuario] = await Promise.all([
      db.restaurante.findUnique({ where: { id: restauranteId }, select: { demo: true } }),
      db.configNotificacao.findUnique({ where: { restauranteId } }),
      db.usuario.findUnique({ where: { id: usuarioId }, select: { email: true } }),
    ]);
    if (restaurante?.demo) throw new ErroNegocio("Na demonstração os envios ficam desligados. Use “Ver prévia”.");
    const r = await enviarTeste(restauranteId, plano.recursos, config ?? CONFIG_PADRAO, usuario?.email ?? "");
    if (!r.enviados.length && !r.erros.length) throw new ErroNegocio("Ligue ao menos um canal e salve antes de testar");
    if (r.erros.length) throw new ErroNegocio(`Falha no envio: ${r.erros.join(" · ")}`);
    const nomes = { EMAIL: "e-mail", CELULAR: "celular", WHATSAPP: "WhatsApp" } as const;
    return sucesso(`Teste enviado: ${r.enviados.map((c) => nomes[c]).join(", ")}`);
  });
}
