import "server-only";
import { db } from "@/lib/db";

export async function dadosCardapio(restauranteId: string) {
  const desde = new Date(Date.now() - 30 * 864e5);
  const [categorias, produtos, insumos, vendas] = await Promise.all([
    db.categoria.findMany({
      where: { restauranteId },
      select: { id: true, nome: true, _count: { select: { produtos: true } } },
      orderBy: [{ ordem: "asc" }, { nome: "asc" }],
    }),
    db.produto.findMany({
      where: { restauranteId },
      include: {
        categoria: { select: { id: true, nome: true } },
        fichaTecnica: { select: { insumoId: true, quantidade: true, insumo: { select: { nome: true, unidade: true } } } },
      },
      orderBy: { nome: "asc" },
    }),
    db.insumo.findMany({ where: { restauranteId }, select: { id: true, nome: true, unidade: true }, orderBy: { nome: "asc" } }),
    db.itemPedido.groupBy({
      by: ["produtoId"],
      _sum: { quantidade: true },
      where: { pedido: { restauranteId, status: "PAGO", fechadoEm: { gte: desde } } },
    }),
  ]);
  const vendidos = new Map(vendas.map((v) => [v.produtoId, v._sum.quantidade ?? 0]));
  return {
    categorias: categorias.map((c) => ({ id: c.id, nome: c.nome, produtos: c._count.produtos })),
    insumos,
    produtos: produtos.map((p) => ({
      id: p.id,
      nome: p.nome,
      descricao: p.descricao,
      preco: p.precoCentavos,
      ativo: p.ativo,
      categoriaId: p.categoria?.id ?? null,
      categoria: p.categoria?.nome ?? null,
      vendidos30: vendidos.get(p.id) ?? 0,
      ficha: p.fichaTecnica.map((f) => ({
        insumoId: f.insumoId,
        nome: f.insumo.nome,
        unidade: f.insumo.unidade,
        quantidade: Number(f.quantidade),
      })),
    })),
  };
}

export type DadosCardapio = Awaited<ReturnType<typeof dadosCardapio>>;
export type ProdutoCardapio = DadosCardapio["produtos"][number];
