import "server-only";
import type { Prisma } from "@prisma/client";

type Tx = Prisma.TransactionClient;

/** Próximo número de pedido do restaurante (cada restaurante tem a própria sequência). */
export async function proximoNumero(tx: Tx, restauranteId: string) {
  const ultimo = await tx.pedido.aggregate({ _max: { numero: true }, where: { restauranteId } });
  return (ultimo._max.numero ?? 0) + 1;
}

/** Abre a comanda de uma mesa, já com a taxa de serviço padrão do restaurante. */
export async function criarComandaMesa(
  tx: Tx,
  d: { restauranteId: string; mesaId: string; usuarioId: string; pessoas?: number | null },
) {
  const restaurante = await tx.restaurante.findUnique({ where: { id: d.restauranteId }, select: { taxaServico: true } });
  return tx.pedido.create({
    data: {
      restauranteId: d.restauranteId,
      numero: await proximoNumero(tx, d.restauranteId),
      tipo: "MESA",
      mesaId: d.mesaId,
      pessoas: d.pessoas ?? null,
      taxaServico: restaurante?.taxaServico ?? 0,
      usuarioId: d.usuarioId,
    },
  });
}
