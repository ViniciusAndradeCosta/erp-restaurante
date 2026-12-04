import "server-only";
import { db } from "@/lib/db";
import { inicioDoDia } from "@/lib/datas";
import { FLUXO, origem, totalPago, totalPedido } from "./regras";

export async function pedidosEmAndamento(restauranteId: string) {
  const pedidos = await db.pedido.findMany({
    where: { restauranteId, status: { in: FLUXO } },
    include: {
      mesa: { select: { numero: true } },
      itens: { select: { id: true, quantidade: true, precoUnitCentavos: true, observacao: true, produto: { select: { nome: true } } } },
      pagamentos: { select: { valorCentavos: true } },
    },
    orderBy: { criadoEm: "asc" },
  });
  return pedidos.map((p) => ({
    id: p.id,
    numero: p.numero,
    tipo: p.tipo,
    status: p.status,
    origem: origem(p),
    criadoEm: p.criadoEm.toISOString(),
    statusEm: p.statusEm.toISOString(),
    total: totalPedido(p),
    pago: totalPago(p.pagamentos),
    online: p.origem === "ONLINE",
    entrega:
      p.tipo === "DELIVERY"
        ? { telefone: p.telefone, endereco: p.endereco, bairro: p.bairro, forma: p.formaPrevista, trocoPara: p.trocoPara }
        : null,
    itens: p.itens.map((i) => ({ id: i.id, nome: i.produto.nome, quantidade: i.quantidade, observacao: i.observacao })),
  }));
}

export async function pedidosEncerradosHoje(restauranteId: string) {
  const pedidos = await db.pedido.findMany({
    where: { restauranteId, status: { in: ["PAGO", "CANCELADO"] }, fechadoEm: { gte: inicioDoDia() } },
    include: {
      mesa: { select: { numero: true } },
      itens: { select: { quantidade: true, precoUnitCentavos: true } },
      pagamentos: { select: { forma: true, valorCentavos: true } },
    },
    orderBy: { fechadoEm: "desc" },
    take: 200,
  });
  return pedidos.map((p) => ({
    id: p.id,
    numero: p.numero,
    tipo: p.tipo,
    status: p.status,
    origem: origem(p),
    criadoEm: p.criadoEm.toISOString(),
    fechadoEm: p.fechadoEm?.toISOString() ?? null,
    total: totalPedido(p),
    itens: p.itens.reduce((s, i) => s + i.quantidade, 0),
    formas: [...new Set(p.pagamentos.map((x) => x.forma))],
  }));
}

export type PedidoQuadro = Awaited<ReturnType<typeof pedidosEmAndamento>>[number];
export type PedidoEncerrado = Awaited<ReturnType<typeof pedidosEncerradosHoje>>[number];

export async function detalhePedido(id: string, restauranteId: string) {
  return db.pedido.findFirst({
    where: { id, restauranteId },
    include: {
      mesa: { select: { numero: true, area: true } },
      cliente: { select: { id: true, nome: true, telefone: true, endereco: true } },
      usuario: { select: { nome: true } },
      itens: { include: { produto: { select: { id: true, nome: true } } }, orderBy: { id: "asc" } },
      pagamentos: { orderBy: { criadoEm: "asc" } },
    },
  });
}

export async function produtosParaVenda(restauranteId: string) {
  const produtos = await db.produto.findMany({
    where: { restauranteId, ativo: true },
    select: { id: true, nome: true, precoCentavos: true, descricao: true, categoria: { select: { id: true, nome: true, ordem: true } } },
    orderBy: { nome: "asc" },
  });
  return produtos
    .map((p) => ({
      id: p.id,
      nome: p.nome,
      preco: p.precoCentavos,
      descricao: p.descricao,
      categoriaId: p.categoria?.id ?? null,
      categoria: p.categoria?.nome ?? "Sem categoria",
      ordem: p.categoria?.ordem ?? 999,
    }))
    .sort((a, b) => a.ordem - b.ordem || a.categoria.localeCompare(b.categoria) || a.nome.localeCompare(b.nome));
}

export type ProdutoVenda = Awaited<ReturnType<typeof produtosParaVenda>>[number];
