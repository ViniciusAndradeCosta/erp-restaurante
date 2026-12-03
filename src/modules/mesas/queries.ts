import "server-only";
import { db } from "@/lib/db";
import { FLUXO, totalPago, totalPedido } from "@/modules/vendas/regras";

/** Mapa do salão: cada mesa com a comanda aberta nela (se houver). */
export async function mapaMesas(restauranteId: string) {
  const [mesas, comandas] = await Promise.all([
    db.mesa.findMany({ where: { restauranteId }, orderBy: { numero: "asc" } }),
    db.pedido.findMany({
      where: { restauranteId, tipo: "MESA", status: { in: FLUXO }, mesaId: { not: null } },
      include: {
        itens: { select: { quantidade: true, precoUnitCentavos: true } },
        pagamentos: { select: { valorCentavos: true } },
        usuario: { select: { nome: true } },
      },
      orderBy: { criadoEm: "asc" },
    }),
  ]);

  const porMesa = new Map<string, typeof comandas>();
  for (const c of comandas) porMesa.set(c.mesaId!, [...(porMesa.get(c.mesaId!) ?? []), c]);

  return (
    mesas
      // Mesa removida do mapa ainda aparece enquanto tiver comanda aberta.
      .filter((m) => m.ativa || porMesa.has(m.id))
      .map((m) => {
        const abertas = porMesa.get(m.id) ?? [];
        const principal = abertas[0];
        return {
          id: m.id,
          numero: m.numero,
          area: m.area,
          lugares: m.lugares,
          ativa: m.ativa,
          comanda: principal
            ? {
                id: principal.id,
                numero: principal.numero,
                status: principal.status,
                criadoEm: principal.criadoEm.toISOString(),
                contaPedidaEm: principal.contaPedidaEm?.toISOString() ?? null,
                pessoas: principal.pessoas,
                atendente: principal.usuario?.nome ?? null,
                itens: principal.itens.reduce((s, i) => s + i.quantidade, 0),
                // Total e pago somam todas as comandas abertas da mesa (conta separada na mesma mesa).
                total: abertas.reduce((s, c) => s + totalPedido(c), 0),
                pago: abertas.reduce((s, c) => s + totalPago(c.pagamentos), 0),
                outras: abertas.length - 1,
              }
            : null,
        };
      })
  );
}

export type MesaMapa = Awaited<ReturnType<typeof mapaMesas>>[number];
