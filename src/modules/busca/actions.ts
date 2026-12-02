"use server";

import { db } from "@/lib/db";
import { ATENDIMENTO, pode } from "@/lib/papeis";
import { exigirRestaurante } from "@/lib/tenant";
import { origem } from "@/modules/vendas/regras";

export type IndiceBusca = {
  produtos: { id: string; nome: string; preco: number; categoria: string | null; ativo: boolean }[];
  clientes: { id: string; nome: string; telefone: string | null }[];
  pedidos: { id: string; numero: number; origem: string; status: string }[];
};

/** Índice leve para a Command Palette (filtrado no cliente = busca instantânea). */
export async function carregarIndiceBusca(): Promise<IndiceBusca> {
  const { restauranteId, papel } = await exigirRestaurante();
  const [produtos, clientes, pedidos] = await Promise.all([
    db.produto.findMany({
      where: { restauranteId },
      select: { id: true, nome: true, precoCentavos: true, ativo: true, categoria: { select: { nome: true } } },
      orderBy: { nome: "asc" },
      take: 500,
    }),
    pode(papel, ATENDIMENTO)
      ? db.cliente.findMany({
          where: { restauranteId },
          select: { id: true, nome: true, telefone: true },
          orderBy: { nome: "asc" },
          take: 500,
        })
      : Promise.resolve([]),
    db.pedido.findMany({
      where: { restauranteId, status: { notIn: ["PAGO", "CANCELADO"] } },
      select: { id: true, numero: true, tipo: true, status: true, clienteNome: true, mesa: { select: { numero: true } } },
      orderBy: { criadoEm: "desc" },
      take: 50,
    }),
  ]);
  return {
    produtos: produtos.map((p) => ({
      id: p.id,
      nome: p.nome,
      preco: p.precoCentavos,
      categoria: p.categoria?.nome ?? null,
      ativo: p.ativo,
    })),
    clientes,
    pedidos: pedidos.map((p) => ({ id: p.id, numero: p.numero, origem: origem(p), status: p.status })),
  };
}
