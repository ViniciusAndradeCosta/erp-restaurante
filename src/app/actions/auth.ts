"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { criarSessao, encerrarSessao } from "@/lib/session";

export type Estado = { erro?: string } | undefined;

const DIAS_TRIAL = 14;

const cadastroSchema = z.object({
  restaurante: z.string().trim().min(2, "Informe o nome do restaurante"),
  nome: z.string().trim().min(2, "Informe seu nome"),
  email: z.string().trim().toLowerCase().email("E-mail inválido"),
  senha: z.string().min(8, "A senha precisa ter pelo menos 8 caracteres"),
});

export async function cadastrar(_: Estado, form: FormData): Promise<Estado> {
  const dados = cadastroSchema.safeParse(Object.fromEntries(form));
  if (!dados.success) return { erro: dados.error.issues[0].message };
  const { restaurante, nome, email, senha } = dados.data;

  if (await db.usuario.findUnique({ where: { email } }))
    return { erro: "Já existe uma conta com este e-mail" };

  const plano = await db.plano.findFirst({ where: { ativo: true }, orderBy: { precoCentavos: "asc" } });
  if (!plano) return { erro: "Nenhum plano disponível. Fale com o suporte." };

  const usuario = await db.$transaction(async (tx) => {
    const r = await tx.restaurante.create({
      data: {
        nome: restaurante,
        assinatura: {
          create: {
            planoId: plano.id,
            status: "TRIAL",
            fimTrial: new Date(Date.now() + DIAS_TRIAL * 864e5),
          },
        },
      },
    });
    return tx.usuario.create({
      data: {
        nome,
        email,
        senhaHash: await bcrypt.hash(senha, 10),
        papel: "DONO",
        restauranteId: r.id,
      },
    });
  });

  await criarSessao({
    usuarioId: usuario.id,
    restauranteId: usuario.restauranteId,
    papel: usuario.papel,
    nome: usuario.nome,
  });
  redirect("/app");
}

export async function entrar(_: Estado, form: FormData): Promise<Estado> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const senha = String(form.get("senha") ?? "");
  const usuario = await db.usuario.findUnique({ where: { email } });
  if (!usuario || !usuario.ativo || !(await bcrypt.compare(senha, usuario.senhaHash)))
    return { erro: "E-mail ou senha incorretos" };

  await criarSessao({
    usuarioId: usuario.id,
    restauranteId: usuario.restauranteId,
    papel: usuario.papel,
    nome: usuario.nome,
  });
  redirect(usuario.papel === "SUPERADMIN" ? "/admin" : "/app");
}

export async function sair() {
  await encerrarSessao();
  redirect("/entrar");
}
