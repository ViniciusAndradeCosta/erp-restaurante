import "server-only";
import type { Contadores } from "@/components/layout/nav";
import { db } from "@/lib/db";
import { chaveCivil, chaveDia, dataCivil, diaDaSemana, inicioDaChave, somarDiasChave } from "@/lib/datas";
import { calcularVariacao, chaveData, chaveDiaMes, chaveSemana } from "@/lib/formato";
import { margensDoCardapio } from "@/modules/cardapio/margens";
import { consumoDiarioPorInsumo } from "@/modules/estoque/queries";
import { NIVEL_ESTOQUE, coberturaDias, nivelEstoque } from "@/modules/estoque/regras";
import { projetarFluxo } from "@/modules/financeiro/regras";
import { FLUXO, MINUTOS_ATRASO } from "@/modules/vendas/regras";
import { montarChecklist } from "./checklist";
import { gerarInsights } from "./insights";

/** Badges do menu lateral (consultas de contagem, baratas). Sem o financeiro no plano, não há contas a contar. */
export async function contadoresShell(restauranteId: string, plano: { financeiro: boolean }): Promise<Contadores> {
  const hoje = dataCivil(chaveDia());
  const [pedidosAbertos, mesas, estoqueCritico, contasVencidas, caixa] = await Promise.all([
    db.pedido.count({ where: { restauranteId, status: { in: FLUXO } } }),
    db.pedido.groupBy({ by: ["mesaId"], where: { restauranteId, tipo: "MESA", status: { in: FLUXO }, mesaId: { not: null } } }),
    db.insumo.count({ where: { restauranteId, quantidade: { lte: db.insumo.fields.estoqueMinimo } } }),
    plano.financeiro
      ? db.lancamento.count({ where: { restauranteId, tipo: "PAGAR", pagoEm: null, vencimento: { lt: hoje } } })
      : Promise.resolve(0),
    db.caixa.findFirst({ where: { restauranteId, fechadoEm: null }, select: { id: true } }),
  ]);
  return { pedidosAbertos, mesasOcupadas: mesas.length, estoqueCritico, contasVencidas, caixaAberto: Boolean(caixa) };
}

const somaPor = <T,>(itens: T[], valor: (t: T) => number) => itens.reduce((s, i) => s + valor(i), 0);

/** Recursos do plano que mudam o painel: sem eles, os alertas e blocos correspondentes saem. */
type RecursosPainel = { financeiro: boolean; fichaTecnica: boolean; lucro: boolean; sugestao: boolean };

export async function dadosDashboard(restauranteId: string, plano: RecursosPainel) {
  const agora = new Date();
  const hoje = chaveDia(agora);
  const inicioHoje = inicioDaChave(hoje);
  const decorrido = agora.getTime() - inicioHoje.getTime();
  const inicioOntem = inicioDaChave(somarDiasChave(hoje, -1));
  const inicioMes = inicioDaChave(`${hoje.slice(0, 8)}01`);
  const [ano, mes] = hoje.split("-").map(Number);
  const inicioMesAnt = inicioDaChave(mes === 1 ? `${ano - 1}-12-01` : `${ano}-${String(mes - 1).padStart(2, "0")}-01`);
  const fimPeriodoAnt = new Date(Math.min(inicioMesAnt.getTime() + (agora.getTime() - inicioMes.getTime()), inicioMes.getTime()));
  const inicio30 = inicioDaChave(somarDiasChave(hoje, -29));
  const inicio28 = inicioDaChave(somarDiasChave(hoje, -28));
  const desde = new Date(Math.min(inicio30.getTime(), inicioMesAnt.getTime(), inicio28.getTime()));
  const seteDias = new Date(agora.getTime() - 7 * 864e5);
  const quatorzeDias = new Date(agora.getTime() - 14 * 864e5);
  const ate = new Date(agora.getTime() + 1);

  const vendasProduto = (de: Date, a: Date) =>
    db.itemPedido.groupBy({
      by: ["produtoId"],
      _sum: { quantidade: true },
      where: { pedido: { restauranteId, status: "PAGO", fechadoEm: { gte: de, lt: a } } },
    });
  const contasAbertas = () =>
    db.lancamento.findMany({
      where: { restauranteId, pagoEm: null, vencimento: { lte: dataCivil(somarDiasChave(hoje, 30)) } },
      select: { id: true, tipo: true, descricao: true, contraparte: true, categoria: true, valorCentavos: true, vencimento: true },
      orderBy: [{ vencimento: "asc" }, { valorCentavos: "desc" }],
    });

  // Lucro por prato: card do painel e alerta de margem (em paralelo com o resto).
  const margensP = plano.lucro ? margensDoCardapio(restauranteId) : Promise.resolve(null);
  const [
    restaurante,
    pagamentos,
    pedidosPagos,
    abertos,
    vendasHoje,
    vendas7,
    vendas7ant,
    produtos,
    fichas,
    insumos,
    consumo,
    lancamentos,
    caixa,
    contagem,
  ] = await Promise.all([
    db.restaurante.findUnique({
      where: { id: restauranteId },
      select: { cnpj: true, telefone: true, assinatura: { select: { status: true, fimTrial: true } } },
    }),
    db.pagamento.findMany({
      where: { pedido: { restauranteId }, criadoEm: { gte: desde } },
      select: { valorCentavos: true, criadoEm: true },
    }),
    db.pedido.findMany({
      where: { restauranteId, status: "PAGO", fechadoEm: { gte: desde } },
      select: { fechadoEm: true },
    }),
    db.pedido.findMany({
      where: { restauranteId, status: { in: FLUXO } },
      select: { status: true, criadoEm: true },
    }),
    vendasProduto(inicioHoje, ate),
    vendasProduto(seteDias, ate),
    vendasProduto(quatorzeDias, seteDias),
    db.produto.findMany({
      where: { restauranteId },
      select: { id: true, nome: true, ativo: true, _count: { select: { fichaTecnica: true } } },
    }),
    db.fichaTecnicaItem.findMany({ where: { produto: { restauranteId } }, select: { produtoId: true, insumoId: true } }),
    db.insumo.findMany({
      where: { restauranteId },
      select: { id: true, nome: true, unidade: true, quantidade: true, estoqueMinimo: true },
    }),
    // Consumo (e a cobertura em dias) vem das vendas × ficha técnica: sem ela no plano, os alertas seguem o estoque mínimo.
    plano.fichaTecnica ? consumoDiarioPorInsumo(restauranteId) : Promise.resolve(new Map<string, number>()),
    plano.financeiro ? contasAbertas() : Promise.resolve([] as Awaited<ReturnType<typeof contasAbertas>>),
    db.caixa.findFirst({ where: { restauranteId, fechadoEm: null }, select: { abertoEm: true } }),
    Promise.all([
      db.caixa.count({ where: { restauranteId } }),
      db.pedido.count({ where: { restauranteId, status: "PAGO" } }),
      db.usuario.count({ where: { restauranteId, ativo: true } }),
    ]),
  ]);

  // ---------- Faturamento e pedidos ----------
  const fat = (de: Date, a: Date) =>
    somaPor(pagamentos.filter((p) => p.criadoEm >= de && p.criadoEm < a), (p) => p.valorCentavos);
  const ped = (de: Date, a: Date) => pedidosPagos.filter((p) => p.fechadoEm! >= de && p.fechadoEm! < a).length;

  const fatHoje = fat(inicioHoje, ate);
  const fatOntem = fat(inicioOntem, new Date(inicioOntem.getTime() + decorrido));
  const fatMes = fat(inicioMes, ate);
  const fatMesAnt = fat(inicioMesAnt, fimPeriodoAnt);
  const pedHoje = ped(inicioHoje, ate);
  const pedOntem = ped(inicioOntem, new Date(inicioOntem.getTime() + decorrido));
  const pedMes = ped(inicioMes, ate);
  const pedMesAnt = ped(inicioMesAnt, fimPeriodoAnt);
  const ticket = (f: number, p: number) => (p ? Math.round(f / p) : 0);
  const ticket7 = ticket(fat(seteDias, ate), ped(seteDias, ate));
  const ticket7ant = ticket(fat(quatorzeDias, seteDias), ped(quatorzeDias, seteDias));

  const porDia = new Map<string, { valor: number; pedidos: number }>();
  for (const p of pagamentos) {
    const k = chaveDia(p.criadoEm);
    const d = porDia.get(k) ?? { valor: 0, pedidos: 0 };
    d.valor += p.valorCentavos;
    porDia.set(k, d);
  }
  for (const p of pedidosPagos) {
    const k = chaveDia(p.fechadoEm!);
    const d = porDia.get(k) ?? { valor: 0, pedidos: 0 };
    d.pedidos += 1;
    porDia.set(k, d);
  }
  const serie = Array.from({ length: 30 }, (_, i) => {
    const chave = somarDiasChave(hoje, i - 29);
    const d = porDia.get(chave) ?? { valor: 0, pedidos: 0 };
    return {
      chave,
      rotulo: i === 29 ? "Hoje" : chaveDiaMes(chave),
      detalhe: i === 29 ? `Hoje, ${chaveData(chave)}` : `${chaveSemana(chave)}, ${chaveData(chave)}`,
      valor: d.valor,
      pedidos: d.pedidos,
      parcial: i === 29,
    };
  });
  const ultimos14 = serie.slice(-14);

  // Média por dia da semana (4 semanas fechadas) para projetar vendas.
  const somaSemana = Array(7).fill(0) as number[];
  for (let i = 1; i <= 28; i++) {
    const k = somarDiasChave(hoje, -i);
    somaSemana[diaDaSemana(k)] += porDia.get(k)?.valor ?? 0;
  }
  const mediaPorDiaSemana = somaSemana.map((s) => s / 4);

  // ---------- Pedidos em andamento ----------
  const porStatus = Object.fromEntries(FLUXO.map((s) => [s, abertos.filter((p) => p.status === s).length])) as Record<
    (typeof FLUXO)[number],
    number
  >;
  const atrasados = abertos.filter(
    (p) => (p.status === "ABERTO" || p.status === "EM_PREPARO") && agora.getTime() - p.criadoEm.getTime() > MINUTOS_ATRASO * 6e4,
  );

  // ---------- Produtos ----------
  const nome = new Map(produtos.map((p) => [p.id, p.nome]));
  const ranking = (lista: typeof vendasHoje) =>
    lista
      .map((v) => ({ id: v.produtoId, nome: nome.get(v.produtoId) ?? "Produto removido", quantidade: v._sum.quantidade ?? 0 }))
      .sort((a, b) => b.quantidade - a.quantidade)
      .slice(0, 5);
  const maisVendidosHoje = ranking(vendasHoje);
  const maisVendidos7 = ranking(vendas7);
  const ant = new Map(vendas7ant.map((v) => [v.produtoId, v._sum.quantidade ?? 0]));
  const insumosDoProduto = new Map<string, string[]>();
  for (const f of fichas) insumosDoProduto.set(f.produtoId, [...(insumosDoProduto.get(f.produtoId) ?? []), f.insumoId]);
  const emAlta = vendas7
    .map((v) => {
      const atual = v._sum.quantidade ?? 0;
      const anterior = ant.get(v.produtoId) ?? 0;
      return {
        nome: nome.get(v.produtoId) ?? "",
        unidades: atual,
        variacao: anterior ? (atual - anterior) / anterior : 0,
        // O alerta "giro alto + estoque baixo" liga produto a insumo pela ficha técnica.
        insumos: plano.fichaTecnica ? (insumosDoProduto.get(v.produtoId) ?? []) : [],
      };
    })
    .filter((p) => p.unidades >= 10 && p.variacao >= 0.25)
    .sort((a, b) => b.variacao - a.variacao);

  // ---------- Estoque ----------
  const estoque = insumos
    .map((i) => {
      const quantidade = Number(i.quantidade);
      const minimo = Number(i.estoqueMinimo);
      const consumoDia = consumo.get(i.id) ?? 0;
      return {
        id: i.id,
        nome: i.nome,
        unidade: i.unidade,
        quantidade,
        minimo,
        consumoDia,
        cobertura: coberturaDias(quantidade, consumoDia),
        nivel: nivelEstoque(quantidade, minimo),
      };
    })
    .sort(
      (a, b) =>
        NIVEL_ESTOQUE[a.nivel].ordem - NIVEL_ESTOQUE[b.nivel].ordem ||
        (a.cobertura ?? 99) - (b.cobertura ?? 99) ||
        // Sem cobertura (sem consumo recente ou sem ficha no plano): o mais distante do mínimo primeiro.
        a.quantidade / (a.minimo || 1) - b.quantidade / (b.minimo || 1),
    );
  const estoqueAlerta = estoque.filter((i) => i.nivel !== "ok" || (i.cobertura !== null && i.cobertura < 3));

  // ---------- Financeiro ----------
  const comChave = lancamentos.map((l) => ({ ...l, chave: chaveCivil(l.vencimento) }));
  const doDia = (tipo: "PAGAR" | "RECEBER") => comChave.filter((l) => l.tipo === tipo && l.chave <= hoje);
  const pagarDia = doDia("PAGAR");
  const receberDia = doDia("RECEBER");
  const vencidas = pagarDia.filter((l) => l.chave < hoje);
  const venceHoje = pagarDia.filter((l) => l.chave === hoje);
  const receberHoje = receberDia.filter((l) => l.chave === hoje);
  const fluxo = projetarFluxo({ hoje, mediaPorDiaSemana, vendidoHoje: fatHoje, lancamentos });

  // ---------- Insights e checklist ----------
  const assinatura = restaurante?.assinatura;
  const diasTrial =
    assinatura?.status === "TRIAL" && assinatura.fimTrial
      ? Math.ceil((assinatura.fimTrial.getTime() - agora.getTime()) / 864e5)
      : null;
  const [caixas, vendasTotais, usuarios] = contagem;

  const margens = await margensP;
  const insights = gerarInsights({
    contasVencidas: { quantidade: vencidas.length, total: somaPor(vencidas, (l) => l.valorCentavos) },
    contasHoje: { quantidade: venceHoje.length, total: somaPor(venceHoje, (l) => l.valorCentavos) },
    receberHoje: { quantidade: receberHoje.length, total: somaPor(receberHoje, (l) => l.valorCentavos) },
    insumos: estoque,
    emAlta,
    pedidosAtrasados: {
      quantidade: atrasados.length,
      maisAntigo: atrasados.length ? Math.round((agora.getTime() - atrasados[0].criadoEm.getTime()) / 6e4) : null,
    },
    pedidosAbertos: abertos.length,
    caixaAbertoHa: caixa ? (agora.getTime() - caixa.abertoEm.getTime()) / 36e5 : null,
    ticketSemana: ticket7ant ? calcularVariacao(ticket7, ticket7ant) : null,
    faturamentoMes: calcularVariacao(fatMes, fatMesAnt),
    produtosSemFicha: plano.fichaTecnica ? produtos.filter((p) => p.ativo && p._count.fichaTecnica === 0).length : 0,
    temInsumos: insumos.length > 0,
    diasTrial,
    margem: margens
      ? {
          meta: margens.meta,
          acima: margens.acimaDaMeta.map((p) => ({ nome: p.nome, cmv: p.cmv, sugerido: p.sugerido })),
          sugestao: plano.sugestao,
        }
      : null,
  });

  const checklist = montarChecklist({
    temDadosEmpresa: Boolean(restaurante?.cnpj || restaurante?.telefone),
    produtos: produtos.length,
    fichaTecnica: plano.fichaTecnica,
    fichas: fichas.length,
    insumos: insumos.length,
    caixas,
    vendas: vendasTotais,
    usuarios,
  });

  return {
    hoje,
    kpis: {
      faturamentoMes: { valor: fatMes, variacao: calcularVariacao(fatMes, fatMesAnt), tendencia: ultimos14.map((d) => d.valor) },
      faturamentoHoje: { valor: fatHoje, variacao: calcularVariacao(fatHoje, fatOntem) },
      ticketMedio: {
        valor: ticket(fatMes, pedMes),
        variacao: calcularVariacao(ticket(fatMes, pedMes), ticket(fatMesAnt, pedMesAnt)),
        tendencia: ultimos14.map((d) => ticket(d.valor, d.pedidos)),
      },
      pedidosHoje: { valor: pedHoje, variacao: calcularVariacao(pedHoje, pedOntem), tendencia: ultimos14.map((d) => d.pedidos) },
      pedidosAbertos: { total: abertos.length, porStatus, atrasados: atrasados.length },
    },
    serie,
    maisVendidos: maisVendidosHoje.length
      ? { periodo: "hoje" as const, itens: maisVendidosHoje }
      : { periodo: "7 dias" as const, itens: maisVendidos7 },
    contas: {
      pagar: pagarDia.slice(0, 6),
      receber: receberDia.slice(0, 6),
      totalPagar: somaPor(pagarDia, (l) => l.valorCentavos),
      totalReceber: somaPor(receberDia, (l) => l.valorCentavos),
      quantidadePagar: pagarDia.length,
      quantidadeReceber: receberDia.length,
    },
    fluxo,
    estoque: {
      alerta: estoqueAlerta.slice(0, 5),
      abaixoMinimo: estoque.filter((i) => i.nivel === "esgotado" || i.nivel === "critico").length,
      emAtencao: estoqueAlerta.filter((i) => i.nivel !== "esgotado" && i.nivel !== "critico").length,
      totalInsumos: insumos.length,
    },
    insights,
    margens,
    checklist,
    caixaAberto: Boolean(caixa),
  };
}

export type DadosDashboard = Awaited<ReturnType<typeof dadosDashboard>>;
