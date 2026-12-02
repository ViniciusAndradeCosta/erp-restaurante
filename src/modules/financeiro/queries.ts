import "server-only";
import { db } from "@/lib/db";
import { chaveCivil, chaveDia, dataCivil, diaDaSemana, inicioDaChave, inicioDoDia, somarDiasChave } from "@/lib/datas";
import { FORMAS } from "@/modules/vendas/regras";
import { projetarFluxo } from "./regras";

/** Lançamentos em aberto + pagos nos últimos 90 dias. */
export async function listarLancamentos(restauranteId: string) {
  const lancamentos = await db.lancamento.findMany({
    where: {
      restauranteId,
      OR: [{ pagoEm: null }, { pagoEm: { gte: new Date(Date.now() - 90 * 864e5) } }],
    },
    include: { cliente: { select: { nome: true } } },
    orderBy: [{ vencimento: "asc" }, { criadoEm: "asc" }],
    take: 1000,
  });
  return lancamentos.map((l) => ({
    id: l.id,
    tipo: l.tipo,
    descricao: l.descricao,
    categoria: l.categoria,
    contraparte: l.contraparte ?? l.cliente?.nome ?? null,
    clienteId: l.clienteId,
    valorCentavos: l.valorCentavos,
    vencimento: chaveCivil(l.vencimento),
    pagoEm: l.pagoEm?.toISOString() ?? null,
    observacao: l.observacao,
  }));
}

export type LancamentoListado = Awaited<ReturnType<typeof listarLancamentos>>[number];

/** Fluxo projetado de 30 dias (mesma regra do painel). */
export async function fluxoProjetado(restauranteId: string) {
  const hoje = chaveDia();
  const inicio28 = inicioDaChave(somarDiasChave(hoje, -28));
  const [pagamentos, pendentes] = await Promise.all([
    db.pagamento.findMany({
      where: { pedido: { restauranteId }, criadoEm: { gte: inicio28 } },
      select: { valorCentavos: true, criadoEm: true },
    }),
    db.lancamento.findMany({
      where: { restauranteId, pagoEm: null, vencimento: { lte: dataCivil(somarDiasChave(hoje, 30)) } },
      select: { tipo: true, valorCentavos: true, vencimento: true },
    }),
  ]);
  const inicioHoje = inicioDoDia();
  const soma = Array(7).fill(0) as number[];
  let vendidoHoje = 0;
  for (const p of pagamentos) {
    if (p.criadoEm >= inicioHoje) vendidoHoje += p.valorCentavos;
    else soma[diaDaSemana(chaveDia(p.criadoEm))] += p.valorCentavos;
  }
  return projetarFluxo({ hoje, mediaPorDiaSemana: soma.map((s) => s / 4), vendidoHoje, lancamentos: pendentes });
}

// ---------- Caixa ----------

function resumirCaixa(c: {
  valorAberturaCentavos: number;
  pagamentos: { forma: string; valorCentavos: number }[];
  movimentos: { tipo: string; valorCentavos: number }[];
}) {
  const porForma = FORMAS.map(([forma, rotulo]) => ({
    forma,
    rotulo,
    valor: c.pagamentos.filter((p) => p.forma === forma).reduce((s, p) => s + p.valorCentavos, 0),
  }));
  const dinheiro = porForma.find((f) => f.forma === "DINHEIRO")!.valor;
  const somaMov = (t: string) => c.movimentos.filter((m) => m.tipo === t).reduce((s, m) => s + m.valorCentavos, 0);
  const sangrias = somaMov("SANGRIA");
  const suprimentos = somaMov("SUPRIMENTO");
  return {
    porForma,
    dinheiro,
    sangrias,
    suprimentos,
    totalVendas: porForma.reduce((s, f) => s + f.valor, 0),
    esperadoGaveta: c.valorAberturaCentavos + dinheiro + suprimentos - sangrias,
  };
}

export async function caixaAtual(restauranteId: string) {
  const caixa = await db.caixa.findFirst({
    where: { restauranteId, fechadoEm: null },
    include: {
      usuario: { select: { nome: true } },
      pagamentos: { include: { pedido: { select: { id: true, numero: true } } }, orderBy: { criadoEm: "desc" } },
      movimentos: { orderBy: { criadoEm: "desc" } },
    },
  });
  if (!caixa) return null;
  const resumo = resumirCaixa(caixa);
  const timeline = [
    ...caixa.pagamentos.map((p) => ({
      id: p.id,
      tipo: "PAGAMENTO" as const,
      forma: p.forma,
      valor: p.valorCentavos,
      quando: p.criadoEm.toISOString(),
      descricao: `Pedido #${p.pedido.numero}`,
      pedidoId: p.pedido.id,
    })),
    ...caixa.movimentos.map((m) => ({
      id: m.id,
      tipo: m.tipo,
      forma: null,
      valor: m.valorCentavos,
      quando: m.criadoEm.toISOString(),
      descricao: m.motivo ?? (m.tipo === "SANGRIA" ? "Sangria" : "Suprimento"),
      pedidoId: null,
    })),
  ].sort((a, b) => b.quando.localeCompare(a.quando));
  return {
    id: caixa.id,
    abertoEm: caixa.abertoEm.toISOString(),
    abertoPor: caixa.usuario.nome,
    abertura: caixa.valorAberturaCentavos,
    ...resumo,
    timeline: timeline.slice(0, 80),
    quantidadePagamentos: caixa.pagamentos.length,
  };
}

export type CaixaAtual = NonNullable<Awaited<ReturnType<typeof caixaAtual>>>;

export async function historicoCaixas(restauranteId: string) {
  const caixas = await db.caixa.findMany({
    where: { restauranteId, fechadoEm: { not: null } },
    include: {
      usuario: { select: { nome: true } },
      pagamentos: { select: { forma: true, valorCentavos: true } },
      movimentos: { select: { tipo: true, valorCentavos: true } },
    },
    orderBy: { abertoEm: "desc" },
    take: 10,
  });
  return caixas.map((c) => {
    const r = resumirCaixa(c);
    const contado = c.valorFechamentoCentavos ?? 0;
    return {
      id: c.id,
      abertoEm: c.abertoEm.toISOString(),
      fechadoEm: c.fechadoEm!.toISOString(),
      usuario: c.usuario.nome,
      abertura: c.valorAberturaCentavos,
      totalVendas: r.totalVendas,
      esperado: r.esperadoGaveta,
      contado,
      diferenca: contado - r.esperadoGaveta,
    };
  });
}
