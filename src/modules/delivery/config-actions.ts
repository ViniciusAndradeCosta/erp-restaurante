"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ErroNegocio, executar, validar } from "@/lib/acao";
import { db } from "@/lib/db";
import { tentarCentavos } from "@/lib/formato";
import { GESTAO, OPERA_CAIXA } from "@/lib/papeis";
import { sucesso, type Resultado } from "@/lib/resultado";
import { exigirRestaurante } from "@/lib/tenant";
import { SLUG_VALIDO, gerarSlug } from "./regras";

const atualizar = () => {
  revalidatePath("/app/configuracoes");
  revalidatePath("/menu/[slug]", "page");
};

const dinheiro = (rotulo: string) =>
  z.preprocess((v) => (String(v ?? "").trim() === "" ? 0 : tentarCentavos(String(v))), z.number({ invalid_type_error: `${rotulo} inválido` }).int().min(0).max(100_000_00));

const configSchema = z.object({
  deliveryAtivo: z.preprocess((v) => v === "true" || v === "on", z.boolean()),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .transform((v) => gerarSlug(v))
    .refine((v) => SLUG_VALIDO.test(v), "Use de 3 a 48 letras, números ou hífens"),
  pedidoMinimo: dinheiro("Pedido mínimo"),
  tempoPreparo: z.coerce.number().int().min(5, "Mínimo de 5 minutos").max(180, "Máximo de 180 minutos"),
});

const RESERVADOS = new Set(["app", "admin", "api", "menu", "entrar", "cadastro", "demo"]);

export async function salvarDelivery(form: FormData): Promise<Resultado<{ slug: string }>> {
  return executar(async () => {
    const { restauranteId } = await exigirRestaurante(GESTAO);
    const d = validar(configSchema, form);
    if (RESERVADOS.has(d.slug)) throw new ErroNegocio("Este endereço é reservado", { slug: "Escolha outro endereço" });
    const dono = await db.restaurante.findUnique({ where: { slug: d.slug }, select: { id: true } });
    if (dono && dono.id !== restauranteId) throw new ErroNegocio("Este endereço já está em uso", { slug: "Já está em uso: tente outro" });
    if (d.deliveryAtivo && !(await db.bairroEntrega.count({ where: { restauranteId, ativo: true } }))) {
      throw new ErroNegocio("Cadastre ao menos um bairro atendido antes de abrir para pedidos");
    }
    await db.restaurante.update({ where: { id: restauranteId }, data: d });
    atualizar();
    return sucesso(d.deliveryAtivo ? "Cardápio digital recebendo pedidos" : "Configurações salvas", { slug: d.slug });
  });
}

/**
 * Pausa ou retoma os pedidos online com um clique (no quadro de pedidos, na correria).
 * O cardápio continua no ar para consulta enquanto pausado.
 */
export async function alternarPedidosOnline(form: FormData): Promise<Resultado> {
  return executar(async () => {
    const { restauranteId } = await exigirRestaurante(OPERA_CAIXA);
    const ativo = form.get("ativo") === "true";
    const r = await db.restaurante.findUnique({ where: { id: restauranteId }, select: { slug: true } });
    if (ativo && !r?.slug) throw new ErroNegocio("Configure o cardápio digital em Configurações antes de abrir");
    if (ativo && !(await db.bairroEntrega.count({ where: { restauranteId, ativo: true } }))) {
      throw new ErroNegocio("Cadastre ao menos um bairro atendido antes de abrir para pedidos");
    }
    await db.restaurante.update({ where: { id: restauranteId }, data: { deliveryAtivo: ativo } });
    atualizar();
    revalidatePath("/app/pedidos");
    return sucesso(ativo ? "Pedidos online abertos" : "Pedidos online pausados");
  });
}

const bairroSchema = z.object({
  id: z.string().optional(),
  nome: z.string().trim().min(2, "Informe o bairro").max(60),
  taxa: dinheiro("Taxa"),
  tempoMin: z.coerce.number().int().min(0).max(180, "Use até 180 minutos"),
});

export async function salvarBairro(form: FormData): Promise<Resultado> {
  return executar(async () => {
    const { restauranteId } = await exigirRestaurante(GESTAO);
    const d = validar(bairroSchema, form);
    const repetido = await db.bairroEntrega.findFirst({
      where: { restauranteId, nome: { equals: d.nome, mode: "insensitive" }, ...(d.id ? { NOT: { id: d.id } } : {}) },
    });
    if (repetido) throw new ErroNegocio("Este bairro já está na lista", { nome: "Já cadastrado" });
    const dados = { nome: d.nome, taxaCentavos: d.taxa, tempoMin: d.tempoMin };
    if (d.id) await db.bairroEntrega.updateMany({ where: { id: d.id, restauranteId }, data: dados });
    else await db.bairroEntrega.create({ data: { ...dados, restauranteId } });
    atualizar();
    return sucesso(d.id ? "Bairro atualizado" : `${d.nome} adicionado`);
  });
}

export async function removerBairro(form: FormData): Promise<Resultado> {
  return executar(async () => {
    const { restauranteId } = await exigirRestaurante(GESTAO);
    await db.bairroEntrega.deleteMany({ where: { id: String(form.get("id") ?? ""), restauranteId } });
    atualizar();
    return sucesso("Bairro removido");
  });
}
