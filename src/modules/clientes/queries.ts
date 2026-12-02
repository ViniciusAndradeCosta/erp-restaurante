import "server-only";
import { db } from "@/lib/db";
import { inicioDoMes } from "@/lib/datas";

/** Clientes com histórico de consumo (pedidos pagos, total gasto e último pedido). */
export async function listarClientes(restauranteId: string) {
  const [clientes, consumo] = await Promise.all([
    db.cliente.findMany({ where: { restauranteId }, orderBy: { nome: "asc" }, take: 1000 }),
    db.pedido.findMany({
      where: { restauranteId, status: "PAGO", clienteId: { not: null } },
      select: { clienteId: true, fechadoEm: true, pagamentos: { select: { valorCentavos: true } } },
    }),
  ]);
  const stats = new Map<string, { pedidos: number; total: number; ultimo: Date | null }>();
  for (const p of consumo) {
    const s = stats.get(p.clienteId!) ?? { pedidos: 0, total: 0, ultimo: null };
    s.pedidos += 1;
    s.total += p.pagamentos.reduce((t, x) => t + x.valorCentavos, 0);
    if (p.fechadoEm && (!s.ultimo || p.fechadoEm > s.ultimo)) s.ultimo = p.fechadoEm;
    stats.set(p.clienteId!, s);
  }
  const inicioMes = inicioDoMes();
  return clientes.map((c) => {
    const s = stats.get(c.id);
    return {
      id: c.id,
      nome: c.nome,
      telefone: c.telefone,
      email: c.email,
      documento: c.documento,
      endereco: c.endereco,
      observacao: c.observacao,
      novo: c.criadoEm >= inicioMes,
      pedidos: s?.pedidos ?? 0,
      total: s?.total ?? 0,
      ultimoPedido: s?.ultimo?.toISOString() ?? null,
    };
  });
}

export type ClienteListado = Awaited<ReturnType<typeof listarClientes>>[number];
