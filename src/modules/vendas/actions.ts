"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormaPagamento, StatusPedido, TipoPedido } from "@prisma/client";
import { ErroNegocio, executar } from "@/lib/acao";
import { db } from "@/lib/db";
import { reais, tentarCentavos } from "@/lib/formato";
import { ATENDIMENTO, OPERA_CAIXA, pode } from "@/lib/papeis";
import { sucesso, type Resultado } from "@/lib/resultado";
import { exigirRestaurante } from "@/lib/tenant";
import { temRecurso } from "@/modules/planos/recursos";
import {
  FLUXO,
  FORMAS,
  ROTULO_FORMA,
  STATUS_PEDIDO,
  encerrado,
  proximoStatus,
  totalItens,
  totalPago,
  totalPedido,
  valorTaxa,
} from "./regras";
import { criarComandaMesa, proximoNumero } from "./servicos";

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

/** Pedido ainda aberto (nem pago nem cancelado). */
async function pedidoAberto(id: string, restauranteId: string) {
  const pedido = await pedidoDoRestaurante(id, restauranteId);
  if (encerrado(pedido.status)) throw new ErroNegocio("Este pedido já foi encerrado");
  return pedido;
}

const pessoasDoForm = (v: FormDataEntryValue | null) => {
  const n = Math.floor(Number(v ?? 0));
  return n >= 1 && n <= 99 ? n : null;
};

// ---------- Pedidos ----------

export async function abrirPedido(form: FormData): Promise<Resultado<{ id: string; numero: number }>> {
  return executar(async () => {
    const s = await exigirRestaurante();
    const tipo = String(form.get("tipo") ?? "BALCAO") as TipoPedido;
    if (!TIPOS.includes(tipo)) throw new ErroNegocio("Tipo de pedido inválido");
    const numeroMesa = Math.floor(Number(form.get("mesa") ?? 0));
    if (tipo === "MESA" && !(numeroMesa > 0 && numeroMesa <= 9999)) {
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
      if (tipo === "MESA") {
        // Mesa digitada que ainda não existe (ou tinha saído do mapa) entra no mapa.
        const mesa = await tx.mesa.upsert({
          where: { restauranteId_numero: { restauranteId: s.restauranteId, numero: numeroMesa } },
          update: { ativa: true },
          create: { restauranteId: s.restauranteId, numero: numeroMesa },
        });
        return criarComandaMesa(tx, {
          restauranteId: s.restauranteId,
          mesaId: mesa.id,
          usuarioId: s.usuarioId,
          pessoas: pessoasDoForm(form.get("pessoas")),
        });
      }
      return tx.pedido.create({
        data: {
          restauranteId: s.restauranteId,
          numero: await proximoNumero(tx, s.restauranteId),
          tipo,
          clienteId,
          clienteNome,
          usuarioId: s.usuarioId,
        },
      });
    });
    atualizar();
    return sucesso(`Pedido #${pedido.numero} aberto`, { id: pedido.id, numero: pedido.numero });
  });
}

/** Mapa de mesas: abre a comanda da mesa livre ou devolve a comanda que já está aberta nela. */
export async function abrirMesa(form: FormData): Promise<Resultado<{ id: string }>> {
  return executar(async () => {
    const s = await exigirRestaurante();
    const mesa = await db.mesa.findFirst({ where: { id: String(form.get("mesaId") ?? ""), restauranteId: s.restauranteId } });
    if (!mesa) throw new ErroNegocio("Mesa não encontrada");
    const aberta = await db.pedido.findFirst({
      where: { restauranteId: s.restauranteId, mesaId: mesa.id, status: { in: FLUXO } },
      orderBy: { criadoEm: "asc" },
      select: { id: true },
    });
    if (aberta) return sucesso(undefined, { id: aberta.id });
    const pedido = await db.$transaction(async (tx) => {
      if (!mesa.ativa) await tx.mesa.update({ where: { id: mesa.id }, data: { ativa: true } });
      return criarComandaMesa(tx, { restauranteId: s.restauranteId, mesaId: mesa.id, usuarioId: s.usuarioId });
    });
    atualizar();
    return sucesso(`Mesa ${mesa.numero} aberta: comanda #${pedido.numero}`, { id: pedido.id });
  });
}

export async function adicionarItem(form: FormData): Promise<Resultado> {
  return executar(async () => {
    const { restauranteId } = await exigirRestaurante();
    const pedido = await pedidoAberto(String(form.get("pedidoId")), restauranteId);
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
    await db.$transaction([
      igual
        ? db.itemPedido.update({ where: { id: igual.id }, data: { quantidade: Math.min(99, igual.quantidade + quantidade) } })
        : db.itemPedido.create({
            data: { pedidoId: pedido.id, produtoId: produto.id, quantidade, precoUnitCentavos: produto.precoCentavos, observacao },
          }),
      // Se a mesa tinha pedido a conta, a conta impressa ficou desatualizada: volta a "ocupada".
      ...(pedido.contaPedidaEm ? [db.pedido.update({ where: { id: pedido.id }, data: { contaPedidaEm: null } })] : []),
    ]);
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

/** Garante que o total (itens + taxa) não fique abaixo do que já foi pago (pagamento parcial). */
function validarTotal(novoSubtotal: number, taxaServico: number, pagamentos: { valorCentavos: number }[], taxaEntrega = 0) {
  const pago = totalPago(pagamentos);
  if (novoSubtotal + valorTaxa(novoSubtotal, taxaServico) + taxaEntrega < pago) {
    throw new ErroNegocio(`Este pedido já tem ${reais(pago)} pagos: o total não pode ficar abaixo disso.`);
  }
}

export async function alterarQuantidade(form: FormData): Promise<Resultado> {
  return executar(async () => {
    const { restauranteId } = await exigirRestaurante();
    const item = await itemEditavel(String(form.get("itemId")), restauranteId);
    const quantidade = Math.min(99, Math.max(1, item.quantidade + Math.sign(Number(form.get("delta") ?? 0))));
    if (quantidade === item.quantidade) return sucesso();
    const novoSubtotal = totalItens(item.pedido.itens) + (quantidade - item.quantidade) * item.precoUnitCentavos;
    validarTotal(novoSubtotal, item.pedido.taxaServico, item.pedido.pagamentos, item.pedido.taxaEntrega);
    await db.itemPedido.update({ where: { id: item.id }, data: { quantidade } });
    atualizar(item.pedidoId);
    return sucesso();
  });
}

export async function removerItem(form: FormData): Promise<Resultado> {
  return executar(async () => {
    const { restauranteId } = await exigirRestaurante();
    const item = await itemEditavel(String(form.get("itemId")), restauranteId);
    validarTotal(totalItens(item.pedido.itens) - item.quantidade * item.precoUnitCentavos, item.pedido.taxaServico, item.pedido.pagamentos, item.pedido.taxaEntrega);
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
    await db.pedido.update({ where: { id: pedido.id }, data: { status: proximo, statusEm: new Date() } });
    atualizar(pedido.id);
    return sucesso(`Pedido #${pedido.numero}: ${STATUS_PEDIDO[proximo].rotulo.toLowerCase()}`);
  });
}

/**
 * Move o pedido para qualquer etapa do fluxo (arrastar no quadro, voltar etapa).
 * Pago e cancelado continuam com caminhos próprios (receber pagamento / cancelar).
 */
export async function moverStatus(form: FormData): Promise<Resultado> {
  return executar(async () => {
    const { restauranteId } = await exigirRestaurante();
    const destino = String(form.get("status")) as StatusPedido;
    if (!FLUXO.includes(destino)) throw new ErroNegocio("Etapa inválida");
    const pedido = await pedidoDoRestaurante(String(form.get("pedidoId")), restauranteId);
    if (!FLUXO.includes(pedido.status)) throw new ErroNegocio("Este pedido já foi encerrado");
    if (pedido.status === destino) return sucesso();
    if (pedido.itens.length === 0) throw new ErroNegocio("Adicione itens antes de mudar a etapa do pedido");
    await db.pedido.update({ where: { id: pedido.id }, data: { status: destino, statusEm: new Date() } });
    atualizar(pedido.id);
    return sucesso(`Pedido #${pedido.numero}: ${STATUS_PEDIDO[destino].rotulo.toLowerCase()}`);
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
    await db.pedido.update({ where: { id: pedido.id }, data: { status: "CANCELADO", fechadoEm: new Date(), statusEm: new Date() } });
    atualizar(pedido.id);
    return sucesso(`Pedido #${pedido.numero} cancelado`);
  });
}

// ---------- Comanda da mesa ----------

export async function definirPessoas(form: FormData): Promise<Resultado> {
  return executar(async () => {
    const { restauranteId } = await exigirRestaurante();
    const pedido = await pedidoAberto(String(form.get("pedidoId")), restauranteId);
    await db.pedido.update({ where: { id: pedido.id }, data: { pessoas: pessoasDoForm(form.get("pessoas")) } });
    atualizar(pedido.id);
    return sucesso();
  });
}

/** Inclui ou tira a taxa de serviço da comanda (o cliente pode recusar a taxa). */
export async function alternarTaxaServico(form: FormData): Promise<Resultado> {
  return executar(async () => {
    const { restauranteId } = await exigirRestaurante();
    const pedido = await pedidoAberto(String(form.get("pedidoId")), restauranteId);
    const restaurante = await db.restaurante.findUnique({ where: { id: restauranteId }, select: { taxaServico: true } });
    const nova = pedido.taxaServico ? 0 : restaurante?.taxaServico || 10;
    validarTotal(totalItens(pedido.itens), nova, pedido.pagamentos, pedido.taxaEntrega);
    await db.pedido.update({ where: { id: pedido.id }, data: { taxaServico: nova } });
    atualizar(pedido.id);
    return sucesso(nova ? `Taxa de serviço de ${nova}% incluída` : "Taxa de serviço retirada");
  });
}

/** Marca que a mesa pediu a conta (o mapa mostra "Pediu a conta"). */
export async function pedirConta(form: FormData): Promise<Resultado> {
  return executar(async () => {
    const { restauranteId } = await exigirRestaurante();
    const pedido = await pedidoAberto(String(form.get("pedidoId")), restauranteId);
    if (pedido.itens.length === 0) throw new ErroNegocio("A comanda ainda não tem itens");
    if (!pedido.contaPedidaEm) await db.pedido.update({ where: { id: pedido.id }, data: { contaPedidaEm: new Date() } });
    atualizar(pedido.id);
    return sucesso();
  });
}

/**
 * Leva a comanda para outra mesa. Se a mesa de destino já tem comanda aberta e `juntar=1`,
 * os itens e pagamentos passam para a comanda de lá e esta deixa de existir.
 */
export async function transferirMesa(form: FormData): Promise<Resultado<{ id: string }>> {
  return executar(async () => {
    const { restauranteId } = await exigirRestaurante();
    const origem = await pedidoAberto(String(form.get("pedidoId")), restauranteId);
    if (origem.tipo !== "MESA") throw new ErroNegocio("Só comandas de mesa podem trocar de mesa");
    const numero = Math.floor(Number(form.get("numero") ?? 0));
    if (!(numero > 0 && numero <= 9999)) throw new ErroNegocio("Escolha a mesa de destino");
    const mesa = await db.mesa.upsert({
      where: { restauranteId_numero: { restauranteId, numero } },
      update: { ativa: true },
      create: { restauranteId, numero },
    });
    if (mesa.id === origem.mesaId) throw new ErroNegocio(`A comanda já está na mesa ${numero}`);
    const destino = await db.pedido.findFirst({
      where: { restauranteId, mesaId: mesa.id, status: { in: FLUXO } },
      orderBy: { criadoEm: "asc" },
    });

    if (!destino) {
      await db.pedido.update({ where: { id: origem.id }, data: { mesaId: mesa.id } });
      atualizar(origem.id);
      return sucesso(`Comanda #${origem.numero} transferida para a mesa ${numero}`, { id: origem.id });
    }
    if (form.get("juntar") !== "1") {
      throw new ErroNegocio(`A mesa ${numero} já tem a comanda #${destino.numero} aberta. Confirme para juntar as comandas.`);
    }
    await db.$transaction(async (tx) => {
      const itensDestino = await tx.itemPedido.findMany({ where: { pedidoId: destino.id } });
      for (const item of origem.itens) {
        // Mesmo produto e preço, sem observação: soma na linha que já existe (como ao adicionar).
        const igual = item.observacao
          ? null
          : itensDestino.find(
              (d) =>
                d.produtoId === item.produtoId &&
                d.precoUnitCentavos === item.precoUnitCentavos &&
                !d.observacao &&
                d.quantidade + item.quantidade <= 99,
            );
        if (igual) {
          igual.quantidade += item.quantidade;
          await tx.itemPedido.update({ where: { id: igual.id }, data: { quantidade: igual.quantidade } });
          await tx.itemPedido.delete({ where: { id: item.id } });
        } else {
          await tx.itemPedido.update({ where: { id: item.id }, data: { pedidoId: destino.id } });
        }
      }
      await tx.pagamento.updateMany({ where: { pedidoId: origem.id }, data: { pedidoId: destino.id } });
      await tx.pedido.update({
        where: { id: destino.id },
        data: {
          pessoas: origem.pessoas || destino.pessoas ? (origem.pessoas ?? 0) + (destino.pessoas ?? 0) : null,
          // Se só uma das comandas tinha taxa de serviço, ela continua (o garçom pode retirar depois).
          taxaServico: destino.taxaServico || origem.taxaServico,
          contaPedidaEm: null,
        },
      });
      await tx.pedido.delete({ where: { id: origem.id } });
    });
    atualizar(destino.id);
    // Esta comanda deixou de existir: vai direto para a comanda que ficou (sem passar pela página "não encontrado").
    redirect(`/app/pedidos/${destino.id}`);
  });
}

// ---------- Pagamento ----------

export async function receberPagamento(form: FormData): Promise<Resultado<{ quitado: boolean }>> {
  return executar(async () => {
    const { restauranteId, plano } = await exigirRestaurante(OPERA_CAIXA);
    const caixa = await db.caixa.findFirst({ where: { restauranteId, fechadoEm: null } });
    if (!caixa) throw new ErroNegocio("Abra o caixa para receber pagamentos");
    const pedido = await pedidoAberto(String(form.get("pedidoId")), restauranteId);
    const forma = String(form.get("forma")) as FormaPagamento;
    if (!FORMAS.some(([f]) => f === forma)) throw new ErroNegocio("Escolha a forma de pagamento");

    const total = totalPedido(pedido);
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
        await tx.pedido.update({ where: { id: pedido.id }, data: { status: "PAGO", fechadoEm: new Date(), statusEm: new Date() } });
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

/** Mesas do mapa com a comanda aberta em cada uma (novo pedido e troca de mesa). */
export async function opcoesMesas() {
  const { restauranteId } = await exigirRestaurante();
  const [mesas, abertas] = await Promise.all([
    db.mesa.findMany({ where: { restauranteId, ativa: true }, select: { numero: true, area: true }, orderBy: { numero: "asc" } }),
    db.pedido.findMany({
      where: { restauranteId, tipo: "MESA", status: { in: FLUXO } },
      select: { id: true, numero: true, mesa: { select: { numero: true } } },
      orderBy: { criadoEm: "asc" },
    }),
  ]);
  const ocupadas = new Map<number, { pedidoId: string; pedidoNumero: number }>();
  for (const p of abertas) if (p.mesa && !ocupadas.has(p.mesa.numero)) ocupadas.set(p.mesa.numero, { pedidoId: p.id, pedidoNumero: p.numero });
  return mesas.map((m) => ({ numero: m.numero, area: m.area, ocupada: ocupadas.get(m.numero) ?? null }));
}

export async function opcoesNovoPedido() {
  const { restauranteId, papel } = await exigirRestaurante();
  const [clientes, ocupadas, mesas] = await Promise.all([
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
    db.mesa.findMany({ where: { restauranteId, ativa: true }, select: { numero: true }, orderBy: { numero: "asc" } }),
  ]);
  const mesasOcupadas = ocupadas
    .filter((p) => p.mesa)
    .map((p) => ({ mesa: p.mesa!.numero, pedidoId: p.id, pedidoNumero: p.numero }));
  const numerosOcupados = new Set(mesasOcupadas.map((m) => m.mesa));
  return {
    clientes,
    mesasOcupadas,
    mesasLivres: mesas.map((m) => m.numero).filter((n) => !numerosOcupados.has(n)),
  };
}
