"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ErroNegocio, executar, validar } from "@/lib/acao";
import { db } from "@/lib/db";
import { ATENDIMENTO, GESTAO } from "@/lib/papeis";
import { sucesso, type Resultado } from "@/lib/resultado";
import { exigirRestaurante } from "@/lib/tenant";

const texto = z
  .string()
  .optional()
  .transform((v) => v?.trim() || null);

const clienteSchema = z.object({
  id: texto,
  nome: z.string().trim().min(2, "Informe o nome do cliente"),
  telefone: texto.refine((v) => !v || v.replace(/\D/g, "").length >= 10, "Telefone incompleto (inclua o DDD)"),
  email: texto.refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v), "E-mail inválido"),
  documento: texto.refine((v) => !v || [11, 14].includes(v.replace(/\D/g, "").length), "CPF ou CNPJ incompleto"),
  endereco: texto,
  observacao: texto,
});

export async function salvarCliente(form: FormData): Promise<Resultado<{ id: string }>> {
  return executar(async () => {
    const { restauranteId } = await exigirRestaurante(ATENDIMENTO);
    const { id, ...dados } = validar(clienteSchema, form);
    if (id) {
      const r = await db.cliente.updateMany({ where: { id, restauranteId }, data: dados });
      if (!r.count) throw new ErroNegocio("Cliente não encontrado");
      revalidatePath("/app", "layout");
      return sucesso(`${dados.nome} atualizado`, { id });
    }
    const c = await db.cliente.create({ data: { ...dados, restauranteId } });
    revalidatePath("/app", "layout");
    return sucesso(`${dados.nome} cadastrado`, { id: c.id });
  });
}

export async function excluirCliente(form: FormData): Promise<Resultado> {
  return executar(async () => {
    const { restauranteId } = await exigirRestaurante(GESTAO);
    const r = await db.cliente.deleteMany({ where: { id: String(form.get("id")), restauranteId } });
    if (!r.count) throw new ErroNegocio("Cliente não encontrado");
    revalidatePath("/app", "layout");
    return sucesso("Cliente excluído. O histórico de pedidos foi mantido.");
  });
}
