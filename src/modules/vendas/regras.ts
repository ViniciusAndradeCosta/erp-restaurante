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

/**
 * Tempo esperado (min) em cada etapa; passou disso, o cartão fica vermelho no quadro.
 * Mesa em "Aberto" é a comanda sendo montada e em "Entregue" é a refeição na mesa: sem meta.
 */
export function metaEtapa(tipo: TipoPedido, status: StatusPedido): number | null {
  if (status === "EM_PREPARO") return 20;
  if (status === "PRONTO") return tipo === "MESA" ? 5 : 10;
  if (status === "ABERTO" && tipo !== "MESA") return 5;
  return null;
}

/** Situação do pedido frente à meta da etapa (null = etapa sem meta). */
export function situacaoEtapa(minutos: number, meta: number | null): "ok" | "alerta" | "atrasado" | null {
  if (meta === null) return null;
  return minutos >= meta ? "atrasado" : minutos >= meta * 0.7 ? "alerta" : "ok";
}

export function origem(p: { tipo: string; mesa?: { numero: number } | null; clienteNome?: string | null }) {
  if (p.tipo === "MESA") return `Mesa ${p.mesa?.numero ?? "?"}`;
  const base = p.tipo === "DELIVERY" ? "Delivery" : "Balcão";
  return p.clienteNome ? `${base} · ${p.clienteNome}` : base;
}

export function totalItens(itens: { quantidade: number; precoUnitCentavos: number }[]) {
  return itens.reduce((s, i) => s + i.quantidade * i.precoUnitCentavos, 0);
}

/** Opções de taxa de serviço (%) para as mesas. 0 = não cobra. */
export const TAXAS_SERVICO = [0, 5, 8, 10, 12, 13, 15] as const;

/** Taxa de serviço sobre os itens, arredondada ao centavo. */
export const valorTaxa = (subtotal: number, pct: number) => Math.round((subtotal * pct) / 100);

/** Total a receber: itens + taxa de serviço (quando a comanda tem) + taxa de entrega (delivery). */
export function totalPedido(p: {
  itens: { quantidade: number; precoUnitCentavos: number }[];
  taxaServico: number;
  taxaEntrega?: number;
}) {
  const subtotal = totalItens(p.itens);
  return subtotal + valorTaxa(subtotal, p.taxaServico) + (p.taxaEntrega ?? 0);
}

export function totalPago(pagamentos: { valorCentavos: number }[]) {
  return pagamentos.reduce((s, p) => s + p.valorCentavos, 0);
}

export function proximoStatus(status: StatusPedido): StatusPedido | null {
  const i = FLUXO.indexOf(status);
  return i < 0 || i === FLUXO.length - 1 ? null : FLUXO[i + 1];
}

export const encerrado = (status: StatusPedido) => status === "PAGO" || status === "CANCELADO";

// ---------- Mesas ----------

export type SituacaoMesa = "livre" | "ocupada" | "conta";

export const SITUACAO_MESA: Record<SituacaoMesa, { rotulo: string; tom: Tom }> = {
  livre: { rotulo: "Livre", tom: "success" },
  ocupada: { rotulo: "Ocupada", tom: "primary" },
  conta: { rotulo: "Pediu a conta", tom: "warning" },
};

export function situacaoMesa(comanda: { contaPedidaEm: string | Date | null } | null): SituacaoMesa {
  if (!comanda) return "livre";
  return comanda.contaPedidaEm ? "conta" : "ocupada";
}

/** Divisões rápidas da conta: as pessoas da mesa primeiro, depois ÷2, ÷3 e ÷4. */
export function divisoesConta(pessoas: number | null | undefined) {
  return [...new Set([pessoas ?? 0, 2, 3, 4].filter((n) => n >= 2 && n <= 20))].slice(0, 4);
}
