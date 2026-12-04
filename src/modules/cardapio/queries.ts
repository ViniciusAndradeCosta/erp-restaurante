import "server-only";
import { db } from "@/lib/db";
import { cmv, custoDoPrato } from "./lucro";

const custoOuNulo = (c: { toNumber(): number } | null, liberado: boolean) => (liberado && c !== null ? c.toNumber() : null);

/** Tela do cardápio. `lucro`: o plano libera o lucro por prato (custos e CMV). */
export async function dadosCardapio(restauranteId: string, { lucro }: { lucro: boolean }) {
  const desde = new Date(Date.now() - 30 * 864e5);
  const [categorias, produtos, insumos, vendas, restaurante] = await Promise.all([
    db.categoria.findMany({
      where: { restauranteId },
      select: { id: true, nome: true, _count: { select: { produtos: true } } },
      orderBy: [{ ordem: "asc" }, { nome: "asc" }],
    }),
    db.produto.findMany({
      where: { restauranteId },
      include: {
        categoria: { select: { id: true, nome: true } },
        fichaTecnica: {
          select: { insumoId: true, quantidade: true, insumo: { select: { nome: true, unidade: true, custo: true } } },
        },
      },
      orderBy: { nome: "asc" },
    }),
    db.insumo.findMany({ where: { restauranteId }, select: { id: true, nome: true, unidade: true, custo: true }, orderBy: { nome: "asc" } }),
    db.itemPedido.groupBy({
      by: ["produtoId"],
      _sum: { quantidade: true },
      where: { pedido: { restauranteId, status: "PAGO", fechadoEm: { gte: desde } } },
    }),
    db.restaurante.findUnique({ where: { id: restauranteId }, select: { metaCmv: true } }),
  ]);
  const vendidos = new Map(vendas.map((v) => [v.produtoId, v._sum.quantidade ?? 0]));
  return {
    metaCmv: restaurante?.metaCmv ?? 35,
    categorias: categorias.map((c) => ({ id: c.id, nome: c.nome, produtos: c._count.produtos })),
    insumos: insumos.map((i) => ({ id: i.id, nome: i.nome, unidade: i.unidade, custo: custoOuNulo(i.custo, lucro) })),
    produtos: produtos.map((p) => {
      const ficha = p.fichaTecnica.map((f) => ({
        insumoId: f.insumoId,
        nome: f.insumo.nome,
        unidade: f.insumo.unidade,
        quantidade: Number(f.quantidade),
        custo: custoOuNulo(f.insumo.custo, lucro),
      }));
      const custo = lucro ? custoDoPrato(ficha) : null;
      return {
        id: p.id,
        nome: p.nome,
        descricao: p.descricao,
        preco: p.precoCentavos,
        ativo: p.ativo,
        esgotado: p.esgotado,
        categoriaId: p.categoria?.id ?? null,
        categoria: p.categoria?.nome ?? null,
        vendidos30: vendidos.get(p.id) ?? 0,
        ficha,
        /** Custo de 1 unidade pela ficha técnica (só com o lucro por prato no plano). */
        custo,
        cmv: custo ? cmv(custo.centavos, p.precoCentavos) : null,
      };
    }),
  };
}

export type DadosCardapio = Awaited<ReturnType<typeof dadosCardapio>>;
export type ProdutoCardapio = DadosCardapio["produtos"][number];
