export const STATUS_PEDIDO: Record<string, { rotulo: string; cor: string }> = {
  ABERTO: { rotulo: "Aberto", cor: "bg-sky-100 text-sky-800" },
  EM_PREPARO: { rotulo: "Em preparo", cor: "bg-amber-100 text-amber-800" },
  PRONTO: { rotulo: "Pronto", cor: "bg-emerald-100 text-emerald-800" },
  ENTREGUE: { rotulo: "Entregue", cor: "bg-violet-100 text-violet-800" },
  PAGO: { rotulo: "Pago", cor: "bg-stone-200 text-stone-700" },
  CANCELADO: { rotulo: "Cancelado", cor: "bg-red-100 text-red-700" },
};

export const PROXIMO_STATUS: Record<string, string> = {
  ABERTO: "Enviar p/ cozinha",
  EM_PREPARO: "Marcar pronto",
  PRONTO: "Marcar entregue",
};

export const FORMAS = [
  ["PIX", "Pix"],
  ["DINHEIRO", "Dinheiro"],
  ["CREDITO", "Crédito"],
  ["DEBITO", "Débito"],
  ["VALE_REFEICAO", "Vale-refeição"],
] as const;

export function origem(p: { tipo: string; mesa?: { numero: number } | null; clienteNome?: string | null }) {
  if (p.tipo === "MESA") return `Mesa ${p.mesa?.numero ?? "?"}`;
  const base = p.tipo === "DELIVERY" ? "Delivery" : "Balcão";
  return p.clienteNome ? `${base} · ${p.clienteNome}` : base;
}
