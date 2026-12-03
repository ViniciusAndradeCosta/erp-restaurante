"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ErroNegocio, executar, validar } from "@/lib/acao";
import { db } from "@/lib/db";
import { cnpjValido } from "@/lib/formato";
import { GESTAO } from "@/lib/papeis";
import { sucesso, type Resultado } from "@/lib/resultado";
import { exigirRestaurante } from "@/lib/tenant";
import { TAXAS_SERVICO } from "@/modules/vendas/regras";

const restauranteSchema = z.object({
  nome: z.string().trim().min(2, "Informe o nome do restaurante"),
  cnpj: z
    .string()
    .optional()
    .transform((v) => v?.replace(/\D/g, "") || null)
    .refine((v) => !v || cnpjValido(v), "CNPJ inválido: confira os dígitos"),
  telefone: z
    .string()
    .optional()
    .transform((v) => v?.trim() || null)
    .refine((v) => !v || v.replace(/\D/g, "").length >= 10, "Telefone incompleto (inclua o DDD)"),
  // Os campos abaixo só vêm no formulário quando fazem sentido (ex.: meta de CMV com o lucro por prato).
  taxaServico: z.coerce
    .number()
    .refine((v) => (TAXAS_SERVICO as readonly number[]).includes(v), "Escolha uma das opções")
    .optional(),
  metaCmv: z.coerce
    .number({ invalid_type_error: "Informe a meta em %" })
    .int("Use um número inteiro")
    .min(15, "Use uma meta entre 15% e 70%")
    .max(70, "Use uma meta entre 15% e 70%")
    .optional(),
});

export async function atualizarRestaurante(form: FormData): Promise<Resultado> {
  return executar(async () => {
    const { restauranteId } = await exigirRestaurante(GESTAO);
    const d = validar(restauranteSchema, form);
    if (d.cnpj) {
      const outro = await db.restaurante.findFirst({ where: { cnpj: d.cnpj, id: { not: restauranteId } }, select: { id: true } });
      if (outro) throw new ErroNegocio("Este CNPJ já está cadastrado em outra conta", { cnpj: "CNPJ já cadastrado" });
    }
    await db.restaurante.update({ where: { id: restauranteId }, data: d });
    revalidatePath("/app", "layout");
    return sucesso("Dados do restaurante salvos");
  });
}

const membroSchema = z.object({
  nome: z.string().trim().min(2, "Informe o nome"),
  email: z.string().trim().toLowerCase().email("E-mail inválido"),
  senha: z.string().min(8, "Senha temporária com pelo menos 8 caracteres"),
  papel: z.enum(["GERENTE", "CAIXA", "GARCOM", "COZINHA"], { message: "Escolha a função" }),
});

export async function adicionarMembro(form: FormData): Promise<Resultado> {
  return executar(async () => {
    const { restauranteId } = await exigirRestaurante(GESTAO);
    const d = validar(membroSchema, form);
    const restaurante = await db.restaurante.findUnique({
      where: { id: restauranteId },
      select: { demo: true, assinatura: { select: { plano: { select: { nome: true, limiteUsuarios: true } } } } },
    });
    if (restaurante?.demo) {
      throw new ErroNegocio("Na demonstração não é possível convidar pessoas. Crie sua conta grátis para montar a equipe.");
    }
    const limite = restaurante?.assinatura?.plano.limiteUsuarios ?? 3;
    const ativos = await db.usuario.count({ where: { restauranteId, ativo: true } });
    if (ativos >= limite) {
      throw new ErroNegocio(`O plano ${restaurante?.assinatura?.plano.nome ?? "atual"} permite até ${limite} usuários ativos. Faça upgrade para adicionar mais.`);
    }
    if (await db.usuario.findUnique({ where: { email: d.email } })) {
      throw new ErroNegocio("Já existe um usuário com este e-mail", { email: "E-mail já cadastrado" });
    }
    await db.usuario.create({
      data: { nome: d.nome, email: d.email, papel: d.papel, restauranteId, senhaHash: await bcrypt.hash(d.senha, 10) },
    });
    revalidatePath("/app", "layout");
    return sucesso(`${d.nome} entrou na equipe. Compartilhe o e-mail e a senha temporária.`);
  });
}

export async function alternarMembro(form: FormData): Promise<Resultado> {
  return executar(async () => {
    const s = await exigirRestaurante(GESTAO);
    const membro = await db.usuario.findFirst({ where: { id: String(form.get("id")), restauranteId: s.restauranteId } });
    if (!membro) throw new ErroNegocio("Usuário não encontrado");
    if (membro.id === s.usuarioId) throw new ErroNegocio("Você não pode desativar o seu próprio acesso");
    if (membro.papel === "DONO" && s.papel !== "DONO") throw new ErroNegocio("Somente o dono pode alterar o acesso de outro dono");
    if (!membro.ativo) {
      const restaurante = await db.restaurante.findUnique({
        where: { id: s.restauranteId },
        select: { assinatura: { select: { plano: { select: { limiteUsuarios: true } } } } },
      });
      const ativos = await db.usuario.count({ where: { restauranteId: s.restauranteId, ativo: true } });
      if (ativos >= (restaurante?.assinatura?.plano.limiteUsuarios ?? 3)) {
        throw new ErroNegocio("Limite de usuários do plano atingido. Desative alguém ou faça upgrade.");
      }
    }
    await db.usuario.update({ where: { id: membro.id }, data: { ativo: !membro.ativo } });
    revalidatePath("/app", "layout");
    return sucesso(membro.ativo ? `Acesso de ${membro.nome} desativado` : `Acesso de ${membro.nome} reativado`);
  });
}
