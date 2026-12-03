"use server";

import { revalidatePath } from "next/cache";
import { ErroNegocio, executar } from "@/lib/acao";
import { db } from "@/lib/db";
import { tentarCentavos, tentarDecimal } from "@/lib/formato";
import { GESTAO } from "@/lib/papeis";
import { sucesso, type Resultado } from "@/lib/resultado";
import { exigirRestaurante } from "@/lib/tenant";
import { temRecurso } from "@/modules/planos/recursos";
import { UNIDADES, custoPorUnidade, qtd } from "./regras";

function atualizar() {
  revalidatePath("/app", "layout");
}

function decimal(form: FormData, campo: string, rotulo: string, { minimo = 0 }: { minimo?: number } = {}) {
  const v = tentarDecimal(String(form.get(campo) ?? "0") || "0");
  if (v === null || v < minimo) throw new ErroNegocio(`${rotulo}: informe um número válido`, { [campo]: "Número inválido" });
  return v;
}

/** Custo por unidade digitado (R$). Vazio = sem custo. undefined = campo fora do formulário (plano sem lucro por prato). */
function custoDoForm(form: FormData) {
  if (!form.has("custo")) return undefined;
  const texto = String(form.get("custo") ?? "").replace(/R\$/g, "").trim();
  if (!texto) return null;
  const v = tentarDecimal(texto);
  if (v === null || v < 0 || v > 1_000_000) throw new ErroNegocio("Custo inválido", { custo: "Use o formato 38,90" });
  return Math.round(v * 1e4) / 1e4;
}

export async function salvarInsumo(form: FormData): Promise<Resultado<{ id: string }>> {
  return executar(async () => {
    const { restauranteId, plano } = await exigirRestaurante(GESTAO);
    // O custo dos insumos é a base do lucro por prato: só é gravado nos planos com esse recurso.
    const custo = temRecurso(plano.recursos, "lucro_prato") ? custoDoForm(form) : undefined;
    const id = String(form.get("id") ?? "") || null;
    const nome = String(form.get("nome") ?? "").trim();
    const unidade = String(form.get("unidade") ?? "");
    if (nome.length < 2) throw new ErroNegocio("Informe o nome do insumo", { nome: "Informe o nome" });
    if (!(UNIDADES as readonly string[]).includes(unidade)) throw new ErroNegocio("Escolha a unidade", { unidade: "Escolha a unidade" });
    const estoqueMinimo = decimal(form, "estoqueMinimo", "Estoque mínimo");

    if (id) {
      const atual = await db.insumo.findFirst({ where: { id, restauranteId } });
      if (!atual) throw new ErroNegocio("Insumo não encontrado");
      await db.insumo.update({ where: { id }, data: { nome, unidade, estoqueMinimo, custo } });
      atualizar();
      return sucesso(`${nome} atualizado`, { id });
    }
    const quantidade = decimal(form, "quantidade", "Quantidade inicial");
    const novo = await db.insumo.create({ data: { restauranteId, nome, unidade, quantidade, estoqueMinimo, custo } });
    atualizar();
    return sucesso(`${nome} cadastrado com ${qtd(quantidade, unidade)}`, { id: novo.id });
  });
}

/**
 * ENTRADA soma ao estoque (compra recebida); AJUSTE define a quantidade contada.
 * Na entrada, o valor pago (opcional) atualiza o custo médio do insumo.
 */
export async function movimentarEstoque(form: FormData): Promise<Resultado> {
  return executar(async () => {
    const { restauranteId, plano } = await exigirRestaurante(GESTAO);
    const insumo = await db.insumo.findFirst({ where: { id: String(form.get("insumoId") ?? ""), restauranteId } });
    if (!insumo) throw new ErroNegocio("Escolha o insumo", { insumoId: "Escolha o insumo" });
    const tipo = form.get("tipo") === "AJUSTE" ? "AJUSTE" : "ENTRADA";
    const valor = decimal(form, "quantidade", "Quantidade");
    if (tipo === "ENTRADA" && valor <= 0) throw new ErroNegocio("Informe a quantidade recebida", { quantidade: "Maior que zero" });

    let custo: number | undefined;
    const textoPago = String(form.get("valorPago") ?? "").trim();
    if (tipo === "ENTRADA" && textoPago && temRecurso(plano.recursos, "lucro_prato")) {
      const pago = tentarCentavos(textoPago);
      if (pago === null || pago <= 0) throw new ErroNegocio("Valor pago inválido", { valorPago: "Use o formato 250,00" });
      // Custo médio ponderado: o que já havia no estoque (ao custo antigo) + o que chegou (ao preço pago).
      const antes = Math.max(0, Number(insumo.quantidade));
      const custoAntes = insumo.custo === null ? null : Number(insumo.custo);
      const medio = custoAntes === null || antes === 0 ? pago / 100 / valor : (antes * custoAntes + pago / 100) / (antes + valor);
      custo = Math.round(medio * 1e4) / 1e4;
    }

    await db.insumo.update({
      where: { id: insumo.id },
      data: { quantidade: tipo === "ENTRADA" ? { increment: valor } : valor, custo },
    });
    atualizar();
    return sucesso(
      tipo === "ENTRADA"
        ? `Entrada de ${qtd(valor, insumo.unidade)} de ${insumo.nome} registrada${
            custo !== undefined ? `. Custo médio: ${custoPorUnidade(custo, insumo.unidade)}` : ""
          }`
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
    select: { id: true, nome: true, unidade: true, quantidade: true, custo: true },
    orderBy: { nome: "asc" },
  });
  return insumos.map((i) => ({
    id: i.id,
    nome: i.nome,
    unidade: i.unidade,
    quantidade: Number(i.quantidade),
    custo: i.custo === null ? null : Number(i.custo),
  }));
}
