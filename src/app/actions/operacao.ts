"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormaPagamento, StatusPedido, TipoPedido } from "@prisma/client";
import { db } from "@/lib/db";
import { paraCentavos } from "@/lib/formato";
import { exigirRestaurante } from "@/lib/tenant";

const FLUXO: StatusPedido[] = ["ABERTO", "EM_PREPARO", "PRONTO", "ENTREGUE"];

function totalPedido(itens: { quantidade: number; precoUnitCentavos: number }[]) {
  return itens.reduce((s, i) => s + i.quantidade * i.precoUnitCentavos, 0);
}

// ---------- Pedidos ----------

export async function abrirPedido(form: FormData) {
  const s = await exigirRestaurante();
  const tipo = String(form.get("tipo") ?? "BALCAO") as TipoPedido;
  const numeroMesa = Number(form.get("mesa") ?? 0);

  const pedido = await db.$transaction(async (tx) => {
    let mesaId: string | null = null;
    if (tipo === "MESA" && numeroMesa > 0) {
      const mesa = await tx.mesa.upsert({
        where: { restauranteId_numero: { restauranteId: s.restauranteId, numero: numeroMesa } },
        update: {},
        create: { restauranteId: s.restauranteId, numero: numeroMesa },
      });
      mesaId = mesa.id;
    }
    const ultimo = await tx.pedido.aggregate({
      _max: { numero: true },
      where: { restauranteId: s.restauranteId },
    });
    return tx.pedido.create({
      data: {
        restauranteId: s.restauranteId,
        numero: (ultimo._max.numero ?? 0) + 1,
        tipo,
        mesaId,
        clienteNome: String(form.get("cliente") ?? "").trim() || null,
        usuarioId: s.usuarioId,
      },
    });
  });
  redirect(`/app/pedidos/${pedido.id}`);
}

async function pedidoDoRestaurante(id: string, restauranteId: string) {
  return db.pedido.findFirstOrThrow({ where: { id, restauranteId }, include: { itens: true, pagamentos: true } });
}

export async function adicionarItem(form: FormData) {
  const { restauranteId } = await exigirRestaurante();
  const pedido = await pedidoDoRestaurante(String(form.get("pedidoId")), restauranteId);
  if (pedido.status === "PAGO" || pedido.status === "CANCELADO") return;
  const produto = await db.produto.findFirstOrThrow({
    where: { id: String(form.get("produtoId")), restauranteId, ativo: true },
  });
  const quantidade = Math.max(1, Math.floor(Number(form.get("quantidade") ?? 1)));
  await db.itemPedido.create({
    data: {
      pedidoId: pedido.id,
      produtoId: produto.id,
      quantidade,
      precoUnitCentavos: produto.precoCentavos,
      observacao: String(form.get("observacao") ?? "").trim() || null,
    },
  });
  revalidatePath(`/app/pedidos/${pedido.id}`);
}

export async function removerItem(form: FormData) {
  const { restauranteId } = await exigirRestaurante();
  const item = await db.itemPedido.findFirstOrThrow({
    where: { id: String(form.get("itemId")), pedido: { restauranteId, status: { notIn: ["PAGO", "CANCELADO"] } } },
  });
  await db.itemPedido.delete({ where: { id: item.id } });
  revalidatePath(`/app/pedidos/${item.pedidoId}`);
}

export async function avancarStatus(form: FormData) {
  const { restauranteId } = await exigirRestaurante();
  const pedido = await pedidoDoRestaurante(String(form.get("pedidoId")), restauranteId);
  const i = FLUXO.indexOf(pedido.status);
  if (i < 0 || i === FLUXO.length - 1) return;
  await db.pedido.update({ where: { id: pedido.id }, data: { status: FLUXO[i + 1] } });
  revalidatePath("/app/pedidos");
  revalidatePath(`/app/pedidos/${pedido.id}`);
}

export async function cancelarPedido(form: FormData) {
  const { restauranteId } = await exigirRestaurante(["DONO", "GERENTE", "CAIXA"]);
  const pedido = await pedidoDoRestaurante(String(form.get("pedidoId")), restauranteId);
  if (pedido.status === "PAGO" || pedido.pagamentos.length > 0) return;
  await db.pedido.update({ where: { id: pedido.id }, data: { status: "CANCELADO", fechadoEm: new Date() } });
  redirect("/app/pedidos");
}

// ---------- Caixa ----------

async function caixaAberto(restauranteId: string) {
  return db.caixa.findFirst({ where: { restauranteId, fechadoEm: null } });
}

export async function receberPagamento(form: FormData) {
  const { restauranteId } = await exigirRestaurante(["DONO", "GERENTE", "CAIXA"]);
  const caixa = await caixaAberto(restauranteId);
  if (!caixa) redirect("/app/caixa");
  const pedido = await pedidoDoRestaurante(String(form.get("pedidoId")), restauranteId);
  if (pedido.status === "PAGO" || pedido.status === "CANCELADO") return;

  const total = totalPedido(pedido.itens);
  const pago = pedido.pagamentos.reduce((s, p) => s + p.valorCentavos, 0);
  const restante = total - pago;
  const textoValor = String(form.get("valor") ?? "").trim();
  const valor = Math.min(textoValor ? paraCentavos(textoValor) : restante, restante);
  if (valor <= 0) return;

  await db.$transaction(async (tx) => {
    await tx.pagamento.create({
      data: { pedidoId: pedido.id, caixaId: caixa.id, forma: String(form.get("forma")) as FormaPagamento, valorCentavos: valor },
    });
    if (pago + valor >= total) {
      await tx.pedido.update({ where: { id: pedido.id }, data: { status: "PAGO", fechadoEm: new Date() } });
      // baixa automática de estoque pela ficha técnica
      for (const item of pedido.itens) {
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
  revalidatePath(`/app/pedidos/${pedido.id}`);
  revalidatePath("/app/caixa");
}

export async function abrirCaixa(form: FormData) {
  const s = await exigirRestaurante(["DONO", "GERENTE", "CAIXA"]);
  if (await caixaAberto(s.restauranteId)) return;
  await db.caixa.create({
    data: {
      restauranteId: s.restauranteId,
      usuarioId: s.usuarioId,
      valorAberturaCentavos: paraCentavos(String(form.get("valor") || "0")),
    },
  });
  revalidatePath("/app/caixa");
}

export async function movimentarCaixa(form: FormData) {
  const { restauranteId } = await exigirRestaurante(["DONO", "GERENTE", "CAIXA"]);
  const caixa = await caixaAberto(restauranteId);
  if (!caixa) return;
  await db.movimentoCaixa.create({
    data: {
      caixaId: caixa.id,
      tipo: form.get("tipo") === "SUPRIMENTO" ? "SUPRIMENTO" : "SANGRIA",
      valorCentavos: paraCentavos(String(form.get("valor"))),
      motivo: String(form.get("motivo") ?? "").trim() || null,
    },
  });
  revalidatePath("/app/caixa");
}

export async function fecharCaixa(form: FormData) {
  const { restauranteId } = await exigirRestaurante(["DONO", "GERENTE", "CAIXA"]);
  const caixa = await caixaAberto(restauranteId);
  if (!caixa) return;
  await db.caixa.update({
    where: { id: caixa.id },
    data: { fechadoEm: new Date(), valorFechamentoCentavos: paraCentavos(String(form.get("valor") || "0")) },
  });
  revalidatePath("/app/caixa");
}
