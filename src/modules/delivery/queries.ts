import "server-only";
import { cache } from "react";
import { db } from "@/lib/db";

/** Restaurante com o cardápio digital publicado e assinatura em dia (null = página não existe). */
export const restaurantePublico = cache(async (slug: string) => {
  const r = await db.restaurante.findUnique({
    where: { slug },
    select: {
      id: true,
      nome: true,
      telefone: true,
      deliveryAtivo: true,
      pedidoMinimo: true,
      tempoPreparo: true,
      assinatura: { select: { status: true, fimTrial: true } },
    },
  });
  if (!r) return null;
  const a = r.assinatura;
  const liberado = a && (a.status === "ATIVA" || (a.status === "TRIAL" && a.fimTrial && a.fimTrial > new Date()));
  return liberado ? r : null;
});

/** Tudo o que a página pública do cardápio mostra. */
export async function cardapioPublico(slug: string) {
  const r = await restaurantePublico(slug);
  if (!r) return null;
  const desde = new Date(Date.now() - 30 * 864e5);
  const [categorias, produtos, bairros, maisVendidos] = await Promise.all([
    db.categoria.findMany({
      where: { restauranteId: r.id },
      select: { id: true, nome: true },
      orderBy: [{ ordem: "asc" }, { nome: "asc" }],
    }),
    db.produto.findMany({
      where: { restauranteId: r.id, ativo: true },
      select: { id: true, nome: true, descricao: true, precoCentavos: true, esgotado: true, categoriaId: true },
      orderBy: { nome: "asc" },
    }),
    db.bairroEntrega.findMany({
      where: { restauranteId: r.id, ativo: true },
      select: { id: true, nome: true, taxaCentavos: true, tempoMin: true },
      orderBy: { nome: "asc" },
    }),
    db.itemPedido.groupBy({
      by: ["produtoId"],
      _sum: { quantidade: true },
      where: { pedido: { restauranteId: r.id, status: "PAGO", fechadoEm: { gte: desde } } },
      orderBy: { _sum: { quantidade: "desc" } },
      take: 4,
    }),
  ]);
  const destaques = new Set(maisVendidos.map((v) => v.produtoId));
  const secoes = [
    ...categorias.map((c) => ({ id: c.id, nome: c.nome })),
    { id: "outros", nome: "Outros" },
  ]
    .map((c) => ({
      ...c,
      produtos: produtos
        .filter((p) => (p.categoriaId ?? "outros") === c.id)
        .map((p) => ({
          id: p.id,
          nome: p.nome,
          descricao: p.descricao,
          preco: p.precoCentavos,
          esgotado: p.esgotado,
          destaque: destaques.has(p.id),
        })),
    }))
    .filter((c) => c.produtos.length > 0);
  return {
    restaurante: {
      nome: r.nome,
      telefone: r.telefone,
      aberto: r.deliveryAtivo && bairros.length > 0,
      pedidoMinimo: r.pedidoMinimo,
      tempoPreparo: r.tempoPreparo,
    },
    secoes,
    bairros,
  };
}

export type CardapioPublico = NonNullable<Awaited<ReturnType<typeof cardapioPublico>>>;
export type ProdutoPublico = CardapioPublico["secoes"][number]["produtos"][number];

/** Aba Delivery das configurações. */
export async function dadosDelivery(restauranteId: string) {
  const [r, bairros, online] = await Promise.all([
    db.restaurante.findUnique({
      where: { id: restauranteId },
      select: { nome: true, slug: true, deliveryAtivo: true, pedidoMinimo: true, tempoPreparo: true },
    }),
    db.bairroEntrega.findMany({ where: { restauranteId }, orderBy: { nome: "asc" } }),
    db.pedido.count({ where: { restauranteId, origem: "ONLINE", criadoEm: { gte: new Date(Date.now() - 30 * 864e5) } } }),
  ]);
  return {
    slug: r?.slug ?? null,
    nome: r?.nome ?? "",
    deliveryAtivo: r?.deliveryAtivo ?? false,
    pedidoMinimo: r?.pedidoMinimo ?? 0,
    tempoPreparo: r?.tempoPreparo ?? 30,
    bairros: bairros.map((b) => ({ id: b.id, nome: b.nome, taxa: b.taxaCentavos, tempoMin: b.tempoMin })),
    pedidosOnline30d: online,
  };
}

export type DadosDelivery = Awaited<ReturnType<typeof dadosDelivery>>;
