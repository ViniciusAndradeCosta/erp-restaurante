"use server";

import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { executar, validar } from "@/lib/acao";
import { db } from "@/lib/db";
import { enviarEmail } from "@/lib/email";
import { falha, sucesso, type Resultado } from "@/lib/resultado";
import { criarSessao, encerrarSessao } from "@/lib/session";
import { planoDoTeste } from "@/modules/planos/queries";
import { criarRestauranteDemo, limparDemosAntigas } from "./demo";
import { cadastroSchema, loginSchema, recuperarSchema, redefinirSchema } from "./schemas";

const DIAS_TRIAL = 14;
const MINUTOS_TOKEN = 60;
// Compara contra um hash falso quando o e-mail não existe: mesmo tempo de resposta.
const HASH_FALSO = bcrypt.hashSync(randomBytes(16).toString("hex"), 10);

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function entrar(form: FormData): Promise<Resultado> {
  return executar(async () => {
    const { email, senha, lembrar } = validar(loginSchema, form);
    const usuario = await db.usuario.findUnique({ where: { email } });
    const confere = await bcrypt.compare(senha, usuario?.senhaHash ?? HASH_FALSO);
    if (!usuario || !usuario.ativo || !confere) {
      return falha("E-mail ou senha incorretos. Confira os dados e tente de novo.");
    }
    await criarSessao(
      { usuarioId: usuario.id, restauranteId: usuario.restauranteId, papel: usuario.papel, nome: usuario.nome },
      { lembrar },
    );
    redirect(usuario.papel === "SUPERADMIN" ? "/admin" : "/app");
  });
}

export async function cadastrar(form: FormData): Promise<Resultado> {
  return executar(async () => {
    const { restaurante, nome, email, senha } = validar(cadastroSchema, form);
    if (await db.usuario.findUnique({ where: { email } })) {
      return falha("Já existe uma conta com este e-mail", { email: "Este e-mail já está em uso. Que tal entrar?" });
    }
    // O teste começa no plano mais completo: o dono experimenta tudo e escolhe o plano no fim.
    const plano = await planoDoTeste();
    if (!plano) return falha("Nenhum plano disponível. Fale com o suporte.");

    const usuario = await db.$transaction(async (tx) => {
      const r = await tx.restaurante.create({
        data: {
          nome: restaurante,
          assinatura: {
            create: { planoId: plano.id, status: "TRIAL", fimTrial: new Date(Date.now() + DIAS_TRIAL * 864e5) },
          },
        },
      });
      return tx.usuario.create({
        data: { nome, email, senhaHash: await bcrypt.hash(senha, 10), papel: "DONO", restauranteId: r.id },
      });
    });

    await criarSessao({
      usuarioId: usuario.id,
      restauranteId: usuario.restauranteId,
      papel: usuario.papel,
      nome: usuario.nome,
    });
    redirect("/app");
  });
}

/** Um clique: cria um restaurante de demonstração isolado e entra nele. */
export async function entrarModoDemo(): Promise<Resultado> {
  return executar(async () => {
    await limparDemosAntigas().catch((e) => console.error("[demo] falha ao limpar demos antigas", e));
    const demo = await criarRestauranteDemo();
    await criarSessao(
      { usuarioId: demo.usuarioId, restauranteId: demo.restauranteId, papel: "DONO", nome: demo.nome },
      { lembrar: false },
    );
    redirect("/app");
  });
}

export async function sair() {
  await encerrarSessao();
  redirect("/entrar");
}

async function origemDaRequisicao() {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export async function solicitarRedefinicao(form: FormData): Promise<Resultado<{ linkDev?: string }>> {
  return executar(async () => {
    const { email } = validar(recuperarSchema, form);
    const usuario = await db.usuario.findUnique({ where: { email } });
    let linkDev: string | undefined;

    if (usuario?.ativo && !usuario.email.endsWith("@demo.invalid")) {
      const recente = await db.tokenSenha.findFirst({
        where: { usuarioId: usuario.id, criadoEm: { gt: new Date(Date.now() - 60_000) } },
      });
      if (!recente) {
        const token = randomBytes(32).toString("base64url");
        await db.tokenSenha.create({
          data: { usuarioId: usuario.id, tokenHash: hashToken(token), expiraEm: new Date(Date.now() + MINUTOS_TOKEN * 6e4) },
        });
        const link = `${await origemDaRequisicao()}/redefinir-senha/${token}`;
        await enviarEmail({
          para: usuario.email,
          assunto: "Redefinição de senha — Comanda ERP",
          texto: `Olá, ${usuario.nome}!\n\nPara criar uma nova senha, acesse:\n${link}\n\nO link vale por ${MINUTOS_TOKEN} minutos. Se não foi você, ignore este e-mail.`,
        });
        if (process.env.NODE_ENV !== "production") linkDev = link;
      }
    }
    // Mesma resposta exista ou não a conta (não revela quais e-mails estão cadastrados).
    return sucesso("Se houver uma conta com esse e-mail, enviamos um link de redefinição.", { linkDev });
  });
}

export async function redefinirSenha(form: FormData): Promise<Resultado> {
  return executar(async () => {
    const { token, senha } = validar(redefinirSchema, form);
    const registro = await db.tokenSenha.findUnique({
      where: { tokenHash: hashToken(token) },
      include: { usuario: true },
    });
    if (!registro || registro.usadoEm || registro.expiraEm < new Date() || !registro.usuario.ativo) {
      return falha("Este link é inválido ou expirou. Solicite um novo.");
    }
    await db.$transaction([
      db.usuario.update({ where: { id: registro.usuarioId }, data: { senhaHash: await bcrypt.hash(senha, 10) } }),
      db.tokenSenha.updateMany({ where: { usuarioId: registro.usuarioId, usadoEm: null }, data: { usadoEm: new Date() } }),
    ]);
    const u = registro.usuario;
    await criarSessao({ usuarioId: u.id, restauranteId: u.restauranteId, papel: u.papel, nome: u.nome });
    redirect(u.papel === "SUPERADMIN" ? "/admin" : "/app");
  });
}
