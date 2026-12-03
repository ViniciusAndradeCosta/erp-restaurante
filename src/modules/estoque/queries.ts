import "server-only";
import { db } from "@/lib/db";
import { coberturaDias, nivelEstoque } from "./regras";

const DIAS_CONSUMO = 7;

/** Consumo médio diário de cada insumo: vendas pagas dos últimos 7 dias × ficha técnica. */
export async function consumoDiarioPorInsumo(restauranteId: string, dias = DIAS_CONSUMO) {
  const desde = new Date(Date.now() - dias * 864e5);
  const [vendas, fichas] = await Promise.all([
    db.itemPedido.groupBy({
      by: ["produtoId"],
      _sum: { quantidade: true },
      where: { pedido: { restauranteId, status: "PAGO", fechadoEm: { gte: desde } } },
    }),
    db.fichaTecnicaItem.findMany({
      where: { produto: { restauranteId } },
      select: { produtoId: true, insumoId: true, quantidade: true },
    }),
  ]);
  const vendido = new Map(vendas.map((v) => [v.produtoId, v._sum.quantidade ?? 0]));
  const consumo = new Map<string, number>();
  for (const f of fichas) {
    const q = vendido.get(f.produtoId) ?? 0;
    if (q) consumo.set(f.insumoId, (consumo.get(f.insumoId) ?? 0) + (q * Number(f.quantidade)) / dias);
  }
  return consumo;
}

export async function listarInsumos(restauranteId: string) {
  const [insumos, consumo] = await Promise.all([
    db.insumo.findMany({
      where: { restauranteId },
      include: { fichaTecnica: { select: { produto: { select: { id: true, nome: true } } } } },
      orderBy: { nome: "asc" },
    }),
    consumoDiarioPorInsumo(restauranteId),
  ]);
  return insumos.map((i) => {
    const quantidade = Number(i.quantidade);
    const minimo = Number(i.estoqueMinimo);
    const consumoDia = consumo.get(i.id) ?? 0;
    return {
      id: i.id,
      nome: i.nome,
      unidade: i.unidade,
      quantidade,
      minimo,
      custo: i.custo === null ? null : Number(i.custo),
      consumoDia,
      cobertura: coberturaDias(quantidade, consumoDia),
      nivel: nivelEstoque(quantidade, minimo),
      produtos: i.fichaTecnica.map((f) => f.produto),
    };
  });
}

export type InsumoListado = Awaited<ReturnType<typeof listarInsumos>>[number];
