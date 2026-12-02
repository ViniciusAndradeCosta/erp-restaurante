import type { FormaPagamento, StatusPedido, TipoPedido } from "@prisma/client";
import type { Tom } from "@/components/ui/estilos";

/** Fluxo operacional de uma comanda (PAGO e CANCELADO encerram o pedido). */
export const FLUXO: StatusPedido[] = ["ABERTO", "EM_PREPARO", "PRONTO", "ENTREGUE"];

export const STATUS_PEDIDO: Record<StatusPedido, { rotulo: string; tom: Tom }> = {
  ABERTO: { rotulo: "Aberto", tom: "info" },
  EM_PREPARO: { rotulo: "Em preparo", tom: "warning" },
  PRONTO: { rotulo: "Pronto", tom: "success" },
  ENTREGUE: { rotulo: "Entregue", tom: "primary" },
  PAGO: { rotulo: "Pago", tom: "neutral" },
  CANCELADO: { rotulo: "Cancelado", tom: "danger" },
};

export const PROXIMO_STATUS: Partial<Record<StatusPedido, string>> = {
  ABERTO: "Enviar p/ cozinha",
  EM_PREPARO: "Marcar pronto",
  PRONTO: "Marcar entregue",
};

export const TIPO_PEDIDO: Record<TipoPedido, string> = {
  MESA: "Mesa",
  BALCAO: "Balcão",
  DELIVERY: "Delivery",
};

export const FORMAS: [FormaPagamento, string][] = [
  ["PIX", "Pix"],
  ["DINHEIRO", "Dinheiro"],
  ["CREDITO", "Crédito"],
  ["DEBITO", "Débito"],
  ["VALE_REFEICAO", "Vale-refeição"],
];

export const ROTULO_FORMA = Object.fromEntries(FORMAS) as Record<FormaPagamento, string>;

/** Minutos a partir dos quais um pedido em andamento é considerado atrasado. */
export const MINUTOS_ATRASO = 30;

export function origem(p: { tipo: string; mesa?: { numero: number } | null; clienteNome?: string | null }) {
  if (p.tipo === "MESA") return `Mesa ${p.mesa?.numero ?? "?"}`;
  const base = p.tipo === "DELIVERY" ? "Delivery" : "Balcão";
  return p.clienteNome ? `${base} · ${p.clienteNome}` : base;
}

export function totalItens(itens: { quantidade: number; precoUnitCentavos: number }[]) {
  return itens.reduce((s, i) => s + i.quantidade * i.precoUnitCentavos, 0);
}

export function totalPago(pagamentos: { valorCentavos: number }[]) {
  return pagamentos.reduce((s, p) => s + p.valorCentavos, 0);
}

export function proximoStatus(status: StatusPedido): StatusPedido | null {
  const i = FLUXO.indexOf(status);
  return i < 0 || i === FLUXO.length - 1 ? null : FLUXO[i + 1];
}

export const encerrado = (status: StatusPedido) => status === "PAGO" || status === "CANCELADO";
