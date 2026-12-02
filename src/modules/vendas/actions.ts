"use server";

import { revalidatePath } from "next/cache";
import type { FormaPagamento, TipoPedido } from "@prisma/client";
import { ErroNegocio, executar } from "@/lib/acao";
import { db } from "@/lib/db";
import { reais, tentarCentavos } from "@/lib/formato";
import { ATENDIMENTO, OPERA_CAIXA, pode } from "@/lib/papeis";
import { sucesso, type Resultado } from "@/lib/resultado";
import { exigirRestaurante } from "@/lib/tenant";
import { temRecurso } from "@/modules/planos/recursos";
import { FORMAS, ROTULO_FORMA, STATUS_PEDIDO, encerrado, proximoStatus, totalItens, totalPago } from "./regras";

const TIPOS: TipoPedido[] = ["MESA", "BALCAO", "DELIVERY"];

function atualizar(pedidoId?: string) {
  revalidatePath("/app", "layout");
  if (pedidoId) revalidatePath(`/app/pedidos/${pedidoId}`);
}

async function pedidoDoRestaurante(id: string, restauranteId: string) {
  const pedido = await db.pedido.findFirst({ where: { id, restauranteId }, include: { itens: true, pagamentos: true } });
  if (!pedido) throw new ErroNegocio("Pedido não encontrado");
  return pedido;
}

// ---------- Pedidos ----------

export async function abrirPedido(form: FormData): Promise<Resultado<{ id: string; numero: number }>> {
  return executar(async () => {
    const s = await exigirRestaurante();
    const tipo = String(form.get("tipo") ?? "BALCAO") as TipoPedido;
    if (!TIPOS.includes(tipo)) throw new ErroNegocio("Tipo de pedido inválido");
    const numeroMesa = Math.floor(Number(form.get("mesa") ?? 0));
    if (tipo === "MESA" && !(numeroMesa > 0)) {
      throw new ErroNegocio("Informe o número da mesa", { mesa: "Informe o número da mesa" });
    }
    let clienteNome = String(form.get("cliente") ?? "").trim() || null;
    let clienteId = String(form.get("clienteId") ?? "") || null;
    if (clienteId) {
      const cliente = await db.cliente.findFirst({ where: { id: clienteId, restauranteId: s.restauranteId } });
      if (!cliente) clienteId = null;
      else clienteNome = cliente.nome;
    }

    const pedido = await db.$transaction(async (tx) => {
      let mesaId: string | null = null;
      if (tipo === "MESA") {
        const mesa = await tx.mesa.upsert({
          where: { restauranteId_numero: { restauranteId: s.restauranteId, numero: numeroMesa } },
          update: {},
          create: { restauranteId: s.restauranteId, numero: numeroMesa },
        });
        mesaId = mesa.id;
      }
      const ultimo = await tx.pedido.aggregate({ _max: { numero: true }, where: { restauranteId: s.restauranteId } });
      return tx.pedido.create({
        data: {
          restauranteId: s.restauranteId,
          numero: (ultimo._max.numero ?? 0) + 1,
          tipo,
          mesaId,
          clienteId: tipo === "MESA" ? null : clienteId,
          clienteNome: tipo === "MESA" ? null : clienteNome,
          usuarioId: s.usuarioId,
        },
      });
    });
    atualizar();
    return sucesso(`Pedido #${pedido.numero} aberto`, { id: pedido.id, numero: pedido.numero });
  });
}

export async function adicionarItem(form: FormData): Promise<Resultado> {
  return executar(async () => {
    const { restauranteId } = await exigirRestaurante();
    const pedido = await pedidoDoRestaurante(String(form.get("pedidoId")), restauranteId);
    if (encerrado(pedido.status)) throw new ErroNegocio("Este pedido já foi encerrado");
    const produto = await db.produto.findFirst({
      where: { id: String(form.get("produtoId")), restauranteId, ativo: true },
    });
    if (!produto) throw new ErroNegocio("Produto indisponível");
    const quantidade = Math.min(99, Math.max(1, Math.floor(Number(form.get("quantidade") ?? 1)) || 1));
    const observacao = String(form.get("observacao") ?? "").trim() || null;
    // Mesmo produto, mesmo preço e sem observação: soma na linha existente (comanda mais limpa).
    const igual = observacao
      ? null
      : pedido.itens.find((i) => i.produtoId === produto.id && i.precoUnitCentavos === produto.precoCentavos && !i.observacao);
    if (igual) {
      await db.itemPedido.update({ where: { id: igual.id }, data: { quantidade: Math.min(99, igual.quantidade + quantidade) } });
    } else {
      await db.itemPedido.create({
        data: { pedidoId: pedido.id, produtoId: produto.id, quantidade, precoUnitCentavos: produto.precoCentavos, observacao },
      });
    }
    atualizar(pedido.id);
    return sucesso(`${quantidade}× ${produto.nome} adicionado`);
  });
}

async function itemEditavel(itemId: string, restauranteId: string) {
  const item = await db.itemPedido.findFirst({
    where: { id: itemId, pedido: { restauranteId } },
    include: { produto: { select: { nome: true } }, pedido: { include: { itens: true, pagamentos: true } } },
  });
  if (!item) throw new ErroNegocio("Item não encontrado");
  if (encerrado(item.pedido.status)) throw new ErroNegocio("Este pedido já foi encerrado");
  return item;
}

/** Garante que o total não fique abaixo do que já foi pago (pagamento parcial). */
function validarTotal(novoTotal: number, pagamentos: { valorCentavos: number }[]) {
  const pago = totalPago(pagamentos);
  if (novoTotal < pago) {
    throw new ErroNegocio(`Este pedido já tem ${reais(pago)} pagos: o total não pode ficar abaixo disso.`);
  }
}

export async function alterarQuantidade(form: FormData): Promise<Resultado> {
  return executar(async () => {
    const { restauranteId } = await exigirRestaurante();
    const item = await itemEditavel(String(form.get("itemId")), restauranteId);
    const quantidade = Math.min(99, Math.max(1, item.quantidade + Math.sign(Number(form.get("delta") ?? 0))));
    if (quantidade === item.quantidade) return sucesso();
    const novoTotal = totalItens(item.pedido.itens) + (quantidade - item.quantidade) * item.precoUnitCentavos;
    validarTotal(novoTotal, item.pedido.pagamentos);
    await db.itemPedido.update({ where: { id: item.id }, data: { quantidade } });
    atualizar(item.pedidoId);
    return sucesso();
  });
}

export async function removerItem(form: FormData): Promise<Resultado> {
  return executar(async () => {
    const { restauranteId } = await exigirRestaurante();
    const item = await itemEditavel(String(form.get("itemId")), restauranteId);
    validarTotal(totalItens(item.pedido.itens) - item.quantidade * item.precoUnitCentavos, item.pedido.pagamentos);
    await db.itemPedido.delete({ where: { id: item.id } });
    atualizar(item.pedidoId);
    return sucesso(`${item.produto.nome} removido`);
  });
}

export async function avancarStatus(form: FormData): Promise<Resultado> {
  return executar(async () => {
    const { restauranteId } = await exigirRestaurante();
    const pedido = await pedidoDoRestaurante(String(form.get("pedidoId")), restauranteId);
    const proximo = proximoStatus(pedido.status);
    if (!proximo) throw new ErroNegocio("Este pedido não pode avançar de etapa");
    if (pedido.itens.length === 0) throw new ErroNegocio("Adicione itens antes de avançar o pedido");
    await db.pedido.update({ where: { id: pedido.id }, data: { status: proximo } });
    atualizar(pedido.id);
    return sucesso(`Pedido #${pedido.numero}: ${STATUS_PEDIDO[proximo].rotulo.toLowerCase()}`);
  });
}

export async function cancelarPedido(form: FormData): Promise<Resultado> {
  return executar(async () => {
    const { restauranteId } = await exigirRestaurante(OPERA_CAIXA);
    const pedido = await pedidoDoRestaurante(String(form.get("pedidoId")), restauranteId);
    if (pedido.status === "PAGO" || pedido.pagamentos.length > 0) {
      throw new ErroNegocio("Pedidos com pagamento registrado não podem ser cancelados");
    }
    if (pedido.status === "CANCELADO") return sucesso("Pedido já estava cancelado");
    await db.pedido.update({ where: { id: pedido.id }, data: { status: "CANCELADO", fechadoEm: new Date() } });
    atualizar(pedido.id);
    return sucesso(`Pedido #${pedido.numero} cancelado`);
  });
}

// ---------- Pagamento ----------

export async function receberPagamento(form: FormData): Promise<Resultado<{ quitado: boolean }>> {
  return executar(async () => {
    const { restauranteId, plano } = await exigirRestaurante(OPERA_CAIXA);
    const caixa = await db.caixa.findFirst({ where: { restauranteId, fechadoEm: null } });
    if (!caixa) throw new ErroNegocio("Abra o caixa para receber pagamentos");
    const pedido = await pedidoDoRestaurante(String(form.get("pedidoId")), restauranteId);
    if (encerrado(pedido.status)) throw new ErroNegocio("Este pedido já foi encerrado");
    const forma = String(form.get("forma")) as FormaPagamento;
    if (!FORMAS.some(([f]) => f === forma)) throw new ErroNegocio("Escolha a forma de pagamento");

    const total = totalItens(pedido.itens);
    const pago = totalPago(pedido.pagamentos);
    const restante = total - pago;
    const texto = String(form.get("valor") ?? "").trim();
    const digitado = texto ? tentarCentavos(texto) : restante;
    if (digitado === null) throw new ErroNegocio("Valor inválido", { valor: "Use o formato 25,90" });
    // Valor acima do restante (ex.: troco em dinheiro) registra só o restante.
    const valor = Math.min(digitado, restante);
    if (valor <= 0) throw new ErroNegocio("Não há valor a receber neste pedido");
    const quitado = pago + valor >= total;

    await db.$transaction(async (tx) => {
      await tx.pagamento.create({ data: { pedidoId: pedido.id, caixaId: caixa.id, forma, valorCentavos: valor } });
      if (quitado) {
        await tx.pedido.update({ where: { id: pedido.id }, data: { status: "PAGO", fechadoEm: new Date() } });
        // baixa automática de estoque pela ficha técnica (recurso do plano)
        const itensComBaixa = temRecurso(plano.recursos, "ficha_tecnica") ? pedido.itens : [];
        for (const item of itensComBaixa) {
          const ficha = await tx.fichaTecnicaItem.findMany({ where: { produtoId: item.produtoId } });
          for (const f of ficha) {
            await tx.insumo.update({
              where: { id: f.insumoId },
              data: { quantidade: { decrement: f.quantidade.mul(item.quantidade) } },
            });
          }
        }
      }
    });
    atualizar(pedido.id);
    return sucesso(
      quitado
        ? `Pedido #${pedido.numero} pago e fechado`
        : `${reais(valor)} recebido em ${ROTULO_FORMA[forma]}. Faltam ${reais(restante - valor)}`,
      { quitado },
    );
  });
}

// ---------- Opções do cadastro rápido ----------

export async function opcoesNovoPedido() {
  const { restauranteId, papel } = await exigirRestaurante();
  const [clientes, ocupadas] = await Promise.all([
    pode(papel, ATENDIMENTO)
      ? db.cliente.findMany({
          where: { restauranteId },
          select: { id: true, nome: true, telefone: true },
          orderBy: { nome: "asc" },
          take: 500,
        })
      : Promise.resolve([]),
    db.pedido.findMany({
      where: { restauranteId, tipo: "MESA", status: { notIn: ["PAGO", "CANCELADO"] } },
      select: { id: true, numero: true, mesa: { select: { numero: true } } },
    }),
  ]);
  return {
    clientes,
    mesasOcupadas: ocupadas
      .filter((p) => p.mesa)
      .map((p) => ({ mesa: p.mesa!.numero, pedidoId: p.id, pedidoNumero: p.numero })),
  };
}
