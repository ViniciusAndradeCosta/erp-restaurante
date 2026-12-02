"use server";

import { revalidatePath } from "next/cache";
import { ErroNegocio, executar } from "@/lib/acao";
import { db } from "@/lib/db";
import { tentarDecimal } from "@/lib/formato";
import { GESTAO } from "@/lib/papeis";
import { sucesso, type Resultado } from "@/lib/resultado";
import { exigirRestaurante } from "@/lib/tenant";
import { UNIDADES, qtd } from "./regras";

function atualizar() {
  revalidatePath("/app", "layout");
}

function decimal(form: FormData, campo: string, rotulo: string, { minimo = 0 }: { minimo?: number } = {}) {
  const v = tentarDecimal(String(form.get(campo) ?? "0") || "0");
  if (v === null || v < minimo) throw new ErroNegocio(`${rotulo}: informe um número válido`, { [campo]: "Número inválido" });
  return v;
}

export async function salvarInsumo(form: FormData): Promise<Resultado<{ id: string }>> {
  return executar(async () => {
    const { restauranteId } = await exigirRestaurante(GESTAO);
    const id = String(form.get("id") ?? "") || null;
    const nome = String(form.get("nome") ?? "").trim();
    const unidade = String(form.get("unidade") ?? "");
    if (nome.length < 2) throw new ErroNegocio("Informe o nome do insumo", { nome: "Informe o nome" });
    if (!(UNIDADES as readonly string[]).includes(unidade)) throw new ErroNegocio("Escolha a unidade", { unidade: "Escolha a unidade" });
    const estoqueMinimo = decimal(form, "estoqueMinimo", "Estoque mínimo");

    if (id) {
      const atual = await db.insumo.findFirst({ where: { id, restauranteId } });
      if (!atual) throw new ErroNegocio("Insumo não encontrado");
      await db.insumo.update({ where: { id }, data: { nome, unidade, estoqueMinimo } });
      atualizar();
      return sucesso(`${nome} atualizado`, { id });
    }
    const quantidade = decimal(form, "quantidade", "Quantidade inicial");
    const novo = await db.insumo.create({ data: { restauranteId, nome, unidade, quantidade, estoqueMinimo } });
    atualizar();
    return sucesso(`${nome} cadastrado com ${qtd(quantidade, unidade)}`, { id: novo.id });
  });
}

/** ENTRADA soma ao estoque (compra recebida); AJUSTE define a quantidade contada. */
export async function movimentarEstoque(form: FormData): Promise<Resultado> {
  return executar(async () => {
    const { restauranteId } = await exigirRestaurante(GESTAO);
    const insumo = await db.insumo.findFirst({ where: { id: String(form.get("insumoId") ?? ""), restauranteId } });
    if (!insumo) throw new ErroNegocio("Escolha o insumo", { insumoId: "Escolha o insumo" });
    const tipo = form.get("tipo") === "AJUSTE" ? "AJUSTE" : "ENTRADA";
    const valor = decimal(form, "quantidade", "Quantidade");
    if (tipo === "ENTRADA" && valor <= 0) throw new ErroNegocio("Informe a quantidade recebida", { quantidade: "Maior que zero" });
    await db.insumo.update({
      where: { id: insumo.id },
      data: { quantidade: tipo === "ENTRADA" ? { increment: valor } : valor },
    });
    atualizar();
    return sucesso(
      tipo === "ENTRADA"
        ? `Entrada de ${qtd(valor, insumo.unidade)} de ${insumo.nome} registrada`
        : `Estoque de ${insumo.nome} ajustado para ${qtd(valor, insumo.unidade)}`,
    );
  });
}

export async function excluirInsumo(form: FormData): Promise<Resultado> {
  return executar(async () => {
    const { restauranteId } = await exigirRestaurante(GESTAO);
    const r = await db.insumo.deleteMany({ where: { id: String(form.get("id")), restauranteId } });
    if (!r.count) throw new ErroNegocio("Insumo não encontrado");
    atualizar();
    return sucesso("Insumo excluído e removido das fichas técnicas");
  });
}

export async function opcoesInsumos() {
  const { restauranteId } = await exigirRestaurante(GESTAO);
  const insumos = await db.insumo.findMany({
    where: { restauranteId },
    select: { id: true, nome: true, unidade: true, quantidade: true },
    orderBy: { nome: "asc" },
  });
  return insumos.map((i) => ({ id: i.id, nome: i.nome, unidade: i.unidade, quantidade: Number(i.quantidade) }));
}
