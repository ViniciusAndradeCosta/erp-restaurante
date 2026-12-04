"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ErroNegocio, executar, validar } from "@/lib/acao";
import { db } from "@/lib/db";
import { reais, tentarCentavos, tentarDecimal } from "@/lib/formato";
import { GESTAO, OPERA_CAIXA } from "@/lib/papeis";
import { sucesso, type Resultado } from "@/lib/resultado";
import { exigirRestaurante } from "@/lib/tenant";
import { exigirRecurso } from "@/modules/planos/acesso";
import { temRecurso } from "@/modules/planos/recursos";
import { custoDoPrato, precoSugerido } from "./lucro";

function atualizar() {
  revalidatePath("/app", "layout");
}

// ---------- Categorias ----------

export async function criarCategoria(form: FormData): Promise<Resultado<{ id: string }>> {
  return executar(async () => {
    const { restauranteId } = await exigirRestaurante(GESTAO);
    const nome = String(form.get("nome") ?? "").trim();
    if (nome.length < 2) throw new ErroNegocio("Informe o nome da categoria", { nome: "Mínimo de 2 letras" });
    const existe = await db.categoria.findFirst({ where: { restauranteId, nome: { equals: nome, mode: "insensitive" } } });
    if (existe) throw new ErroNegocio("Já existe uma categoria com esse nome", { nome: "Nome já usado" });
    const ultima = await db.categoria.aggregate({ _max: { ordem: true }, where: { restauranteId } });
    const c = await db.categoria.create({ data: { restauranteId, nome, ordem: (ultima._max.ordem ?? 0) + 1 } });
    atualizar();
    return sucesso(`Categoria "${nome}" criada`, { id: c.id });
  });
}

export async function renomearCategoria(form: FormData): Promise<Resultado> {
  return executar(async () => {
    const { restauranteId } = await exigirRestaurante(GESTAO);
    const nome = String(form.get("nome") ?? "").trim();
    if (nome.length < 2) throw new ErroNegocio("Informe o nome da categoria");
    const r = await db.categoria.updateMany({ where: { id: String(form.get("id")), restauranteId }, data: { nome } });
    if (!r.count) throw new ErroNegocio("Categoria não encontrada");
    atualizar();
    return sucesso("Categoria renomeada");
  });
}

export async function excluirCategoria(form: FormData): Promise<Resultado> {
  return executar(async () => {
    const { restauranteId } = await exigirRestaurante(GESTAO);
    const r = await db.categoria.deleteMany({ where: { id: String(form.get("id")), restauranteId } });
    if (!r.count) throw new ErroNegocio("Categoria não encontrada");
    atualizar();
    return sucesso("Categoria excluída. Os produtos dela ficaram sem categoria.");
  });
}

// ---------- Produtos ----------

const produtoSchema = z.object({
  id: z.string().optional(),
  nome: z.string().trim().min(2, "Informe o nome do produto"),
  preco: z
    .string()
    .transform((v) => tentarCentavos(v))
    .refine((v): v is number => v !== null, "Informe um preço válido (ex.: 29,90)"),
  categoriaId: z
    .string()
    .optional()
    .transform((v) => v || null),
  descricao: z
    .string()
    .optional()
    .transform((v) => v?.trim() || null),
});

export async function salvarProduto(form: FormData): Promise<Resultado<{ id: string }>> {
  return executar(async () => {
    const { restauranteId } = await exigirRestaurante(GESTAO);
    const d = validar(produtoSchema, form);
    if (d.categoriaId) {
      // garante que a categoria é deste restaurante
      const cat = await db.categoria.findFirst({ where: { id: d.categoriaId, restauranteId } });
      if (!cat) throw new ErroNegocio("Categoria inválida", { categoriaId: "Escolha uma categoria da lista" });
    }
    const dados = {
      nome: d.nome,
      precoCentavos: d.preco,
      categoriaId: d.categoriaId,
      descricao: d.descricao,
    };
    if (d.id) {
      const atual = await db.produto.findFirst({ where: { id: d.id, restauranteId } });
      if (!atual) throw new ErroNegocio("Produto não encontrado");
      await db.produto.update({ where: { id: atual.id }, data: dados });
      atualizar();
      return sucesso(`${d.nome} atualizado`, { id: atual.id });
    }
    const p = await db.produto.create({ data: { ...dados, restauranteId } });
    atualizar();
    return sucesso(`${d.nome} adicionado ao cardápio por ${reais(d.preco)}`, { id: p.id });
  });
}

export async function alternarProduto(form: FormData): Promise<Resultado> {
  return executar(async () => {
    const { restauranteId } = await exigirRestaurante(GESTAO);
    const p = await db.produto.findFirst({ where: { id: String(form.get("id")), restauranteId } });
    if (!p) throw new ErroNegocio("Produto não encontrado");
    await db.produto.update({ where: { id: p.id }, data: { ativo: !p.ativo } });
    atualizar();
    return sucesso(p.ativo ? `${p.nome} desativado (sai das vendas)` : `${p.nome} ativado`);
  });
}

/**
 * Esgotado hoje: o prato continua no cardápio (aparece como esgotado no cardápio digital),
 * mas não pode ser pedido online. Coisa do dia a dia, então o caixa também pode marcar.
 */
export async function alternarEsgotado(form: FormData): Promise<Resultado> {
  return executar(async () => {
    const { restauranteId } = await exigirRestaurante(OPERA_CAIXA);
    const p = await db.produto.findFirst({ where: { id: String(form.get("id")), restauranteId } });
    if (!p) throw new ErroNegocio("Produto não encontrado");
    await db.produto.update({ where: { id: p.id }, data: { esgotado: !p.esgotado } });
    atualizar();
    revalidatePath("/menu/[slug]", "page");
    return sucesso(p.esgotado ? `${p.nome} disponível de novo` : `${p.nome} marcado como esgotado`);
  });
}

// ---------- Ficha técnica ----------

/** Substitui a ficha técnica do produto (insumo + quantidade por unidade vendida). */
export async function salvarFichaTecnica(form: FormData): Promise<Resultado> {
  return executar(async () => {
    const { restauranteId } = await exigirRecurso("ficha_tecnica", GESTAO);
    const produto = await db.produto.findFirst({ where: { id: String(form.get("produtoId")), restauranteId } });
    if (!produto) throw new ErroNegocio("Produto não encontrado");
    const insumos = form.getAll("insumoId").map(String);
    const quantidades = form.getAll("quantidade").map((q) => tentarDecimal(String(q)));
    const linhas = insumos
      .map((insumoId, i) => ({ insumoId, quantidade: quantidades[i] }))
      .filter((l) => l.insumoId);
    if (linhas.some((l) => l.quantidade === null || l.quantidade <= 0)) {
      throw new ErroNegocio("Informe quantidades maiores que zero em todos os insumos");
    }
    if (new Set(linhas.map((l) => l.insumoId)).size !== linhas.length) {
      throw new ErroNegocio("Cada insumo pode aparecer só uma vez na ficha");
    }
    const validos = await db.insumo.count({ where: { restauranteId, id: { in: linhas.map((l) => l.insumoId) } } });
    if (validos !== linhas.length) throw new ErroNegocio("Insumo inválido na ficha");

    await db.$transaction([
      db.fichaTecnicaItem.deleteMany({ where: { produtoId: produto.id } }),
      db.fichaTecnicaItem.createMany({
        data: linhas.map((l) => ({ produtoId: produto.id, insumoId: l.insumoId, quantidade: l.quantidade! })),
      }),
    ]);
    atualizar();
    return sucesso(linhas.length ? `Ficha técnica de ${produto.nome} salva` : `Ficha técnica de ${produto.nome} removida`);
  });
}

// ---------- Sugestão de preço ----------

/**
 * Aplica o preço sugerido (o que traz o CMV de volta à meta). Com `preco`, volta ao preço informado
 * (o "Desfazer" do aviso).
 */
export async function aplicarPrecoSugerido(form: FormData): Promise<Resultado<{ anterior: number; novo: number }>> {
  return executar(async () => {
    const { restauranteId } = await exigirRecurso("sugestao_preco", GESTAO);
    const produto = await db.produto.findFirst({
      where: { id: String(form.get("produtoId") ?? ""), restauranteId },
      include: { fichaTecnica: { select: { quantidade: true, insumo: { select: { custo: true } } } } },
    });
    if (!produto) throw new ErroNegocio("Produto não encontrado");

    let novo: number;
    const desfazer = String(form.get("preco") ?? "");
    if (desfazer) {
      const v = tentarCentavos(desfazer);
      if (!v) throw new ErroNegocio("Preço inválido");
      novo = v;
    } else {
      const custo = custoDoPrato(
        produto.fichaTecnica.map((f) => ({ quantidade: Number(f.quantidade), custo: f.insumo.custo === null ? null : Number(f.insumo.custo) })),
      );
      if (!custo) throw new ErroNegocio("Cadastre o custo dos insumos da ficha técnica para calcular o preço sugerido");
      const restaurante = await db.restaurante.findUnique({ where: { id: restauranteId }, select: { metaCmv: true } });
      novo = precoSugerido(custo.centavos, restaurante?.metaCmv ?? 35);
      if (novo <= produto.precoCentavos) throw new ErroNegocio(`${produto.nome} já está dentro da meta de CMV`);
    }
    await db.produto.update({ where: { id: produto.id }, data: { precoCentavos: novo } });
    atualizar();
    return sucesso(`${produto.nome}: de ${reais(produto.precoCentavos)} para ${reais(novo)}`, {
      anterior: produto.precoCentavos,
      novo,
    });
  });
}

/** Opções do formulário de produto (cadastro rápido global). */
export async function opcoesProduto() {
  const { restauranteId, plano } = await exigirRestaurante(GESTAO);
  const lucro = temRecurso(plano.recursos, "lucro_prato");
  const [categorias, insumos] = await Promise.all([
    db.categoria.findMany({ where: { restauranteId }, select: { id: true, nome: true }, orderBy: [{ ordem: "asc" }, { nome: "asc" }] }),
    db.insumo.findMany({ where: { restauranteId }, select: { id: true, nome: true, unidade: true, custo: true }, orderBy: { nome: "asc" } }),
  ]);
  return {
    categorias,
    insumos: insumos.map((i) => ({ id: i.id, nome: i.nome, unidade: i.unidade, custo: lucro && i.custo !== null ? Number(i.custo) : null })),
  };
}
