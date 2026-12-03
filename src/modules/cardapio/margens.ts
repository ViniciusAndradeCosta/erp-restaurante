import "server-only";
import { db } from "@/lib/db";
import { acimaDaMeta, custoDoPrato, precoSugerido } from "./lucro";

/**
 * Lucro por prato dos últimos 30 dias, pelo preço e custo atuais (painel, resumo diário e alertas de margem).
 * Só entram os pratos ativos com custo calculável pela ficha técnica.
 */
export async function margensDoCardapio(restauranteId: string, dias = 30) {
  const desde = new Date(Date.now() - dias * 864e5);
  const [restaurante, produtos, vendas] = await Promise.all([
    db.restaurante.findUnique({ where: { id: restauranteId }, select: { metaCmv: true } }),
    db.produto.findMany({
      where: { restauranteId, ativo: true },
      select: {
        id: true,
        nome: true,
        precoCentavos: true,
        fichaTecnica: { select: { quantidade: true, insumo: { select: { custo: true } } } },
      },
    }),
    db.itemPedido.groupBy({
      by: ["produtoId"],
      _sum: { quantidade: true },
      where: { pedido: { restauranteId, status: "PAGO", fechadoEm: { gte: desde } } },
    }),
  ]);
  const meta = restaurante?.metaCmv ?? 35;
  const vendidos = new Map(vendas.map((v) => [v.produtoId, v._sum.quantidade ?? 0]));

  const pratos = produtos.flatMap((p) => {
    const custo = custoDoPrato(
      p.fichaTecnica.map((f) => ({ quantidade: Number(f.quantidade), custo: f.insumo.custo === null ? null : Number(f.insumo.custo) })),
    );
    if (!custo || p.precoCentavos <= 0) return [];
    const cmv = custo.centavos / p.precoCentavos;
    const qtd = vendidos.get(p.id) ?? 0;
    return [
      {
        id: p.id,
        nome: p.nome,
        preco: p.precoCentavos,
        custo: custo.centavos,
        completo: custo.completo,
        cmv,
        lucroUnit: p.precoCentavos - custo.centavos,
        vendidos: qtd,
        lucro: (p.precoCentavos - custo.centavos) * qtd,
        sugerido: acimaDaMeta(cmv, meta) ? precoSugerido(custo.centavos, meta) : null,
      },
    ];
  });

  const receita = pratos.reduce((s, p) => s + p.preco * p.vendidos, 0);
  const custoVendido = pratos.reduce((s, p) => s + p.custo * p.vendidos, 0);
  return {
    meta,
    dias,
    /** Do maior para o menor lucro no período. */
    pratos: [...pratos].sort((a, b) => b.lucro - a.lucro || b.lucroUnit - a.lucroUnit),
    /** CMV médio ponderado pelas vendas (null sem vendas no período). */
    cmvMedio: receita ? custoVendido / receita : null,
    lucroTotal: receita - custoVendido,
    /** Pratos com CMV acima da meta, do pior para o melhor. */
    acimaDaMeta: pratos.filter((p) => p.sugerido !== null).sort((a, b) => b.cmv - a.cmv),
    semCusto: produtos.length - pratos.length,
  };
}

export type MargensCardapio = Awaited<ReturnType<typeof margensDoCardapio>>;
