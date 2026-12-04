import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import type { FormaPagamento, Prisma, StatusPedido, TipoMovimento, TipoPedido } from "@prisma/client";
import { ErroNegocio } from "@/lib/acao";
import { db } from "@/lib/db";
import { chaveDia, dataCivil, diaDaSemana, inicioDaChave, somarDiasChave } from "@/lib/datas";
import { planoDoTeste } from "@/modules/planos/queries";

/**
 * Modo Demonstração: cada clique cria um restaurante ISOLADO (multi-tenant)
 * com ~60 dias de operação realista. O visitante pode mexer à vontade sem
 * afetar ninguém; demos com mais de 24h são apagadas automaticamente.
 */

const HORAS_VIDA_DEMO = 24;
const DIAS_HISTORICO = 60;
const LIMITE_DEMOS_POR_HORA = 300;

// ---------- Catálogo fictício ----------

/** Taxa de serviço das mesas na demonstração (%). */
const TAXA_SERVICO = 10;

const CATEGORIAS = ["Pratos principais", "Massas", "Pizzas", "Lanches", "Bebidas", "Sobremesas"] as const;
type NomeCategoria = (typeof CATEGORIAS)[number];

type InsumoDemo = { chave: string; nome: string; unidade: string; coberturaDias: number; custo?: number };
const INSUMOS: InsumoDemo[] = [
  { chave: "mucarela", nome: "Muçarela", unidade: "kg", coberturaDias: 1.3, custo: 42 },
  { chave: "farinha", nome: "Farinha de trigo", unidade: "kg", coberturaDias: 9, custo: 5.2 },
  { chave: "tomate", nome: "Molho de tomate", unidade: "kg", coberturaDias: 6.5, custo: 12 },
  { chave: "calabresa", nome: "Calabresa", unidade: "kg", coberturaDias: 4.2, custo: 34 },
  { chave: "file", nome: "Filé mignon", unidade: "kg", coberturaDias: 5.5, custo: 98 },
  { chave: "picanha", nome: "Picanha", unidade: "kg", coberturaDias: 0.8, custo: 92 },
  { chave: "frango", nome: "Peito de frango", unidade: "kg", coberturaDias: 7, custo: 24 },
  { chave: "carne_moida", nome: "Carne moída", unidade: "kg", coberturaDias: 3.8, custo: 42 },
  { chave: "massa", nome: "Massa seca", unidade: "kg", coberturaDias: 12, custo: 14 },
  { chave: "arroz", nome: "Arroz arbóreo", unidade: "kg", coberturaDias: 10, custo: 38 },
  { chave: "cogumelo", nome: "Cogumelos frescos", unidade: "kg", coberturaDias: 2.2, custo: 72 },
  { chave: "pao", nome: "Pão brioche", unidade: "un", coberturaDias: 5, custo: 2.4 },
  { chave: "refri", nome: "Refrigerante lata", unidade: "un", coberturaDias: 8, custo: 2.9 },
  { chave: "cerveja", nome: "Cerveja long neck", unidade: "un", coberturaDias: 6, custo: 4.8 },
  { chave: "limao", nome: "Limão", unidade: "kg", coberturaDias: 5 },
  { chave: "chocolate", nome: "Chocolate meio amargo", unidade: "kg", coberturaDias: 7, custo: 68 },
  { chave: "leite_cond", nome: "Leite condensado", unidade: "un", coberturaDias: 0, custo: 7.5 },
];

type ProdutoDemo = {
  chave: string;
  nome: string;
  categoria: NomeCategoria;
  preco: number;
  pop: number; // popularidade relativa
  descricao?: string;
  ativo?: boolean;
  ficha?: Record<string, number>;
  emAlta?: boolean; // vendas crescendo na última semana
};

const PRODUTOS: ProdutoDemo[] = [
  { chave: "parmegiana", nome: "Filé à parmegiana", categoria: "Pratos principais", preco: 6290, pop: 9, descricao: "Filé empanado, molho de tomate e muçarela gratinada. Acompanha arroz e fritas.", ficha: { file: 0.22, mucarela: 0.08, tomate: 0.1 } },
  { chave: "frango", nome: "Frango grelhado com legumes", categoria: "Pratos principais", preco: 3990, pop: 7, descricao: "Peito de frango grelhado com legumes salteados.", ficha: { frango: 0.25 } },
  { chave: "picanha", nome: "Picanha na chapa", categoria: "Pratos principais", preco: 8990, pop: 6, descricao: "Picanha fatiada para 2 pessoas, farofa, vinagrete e arroz.", ficha: { picanha: 0.4 } },
  { chave: "risoto", nome: "Risoto de cogumelos", categoria: "Pratos principais", preco: 5490, pop: 5, ficha: { arroz: 0.12, cogumelo: 0.15 } },
  { chave: "bolonhesa", nome: "Spaghetti à bolonhesa", categoria: "Massas", preco: 4290, pop: 7, ficha: { massa: 0.15, carne_moida: 0.12, tomate: 0.12 } },
  { chave: "alfredo", nome: "Fettuccine Alfredo", categoria: "Massas", preco: 4690, pop: 4, ficha: { massa: 0.15, mucarela: 0.05 } },
  { chave: "lasanha", nome: "Lasanha da casa", categoria: "Massas", preco: 4990, pop: 6, ficha: { massa: 0.12, carne_moida: 0.15, mucarela: 0.12, tomate: 0.1 } },
  { chave: "margherita", nome: "Pizza Margherita", categoria: "Pizzas", preco: 5490, pop: 8, ficha: { farinha: 0.3, mucarela: 0.25, tomate: 0.12 } },
  { chave: "calabresa", nome: "Pizza Calabresa", categoria: "Pizzas", preco: 5290, pop: 8, emAlta: true, ficha: { farinha: 0.3, mucarela: 0.2, calabresa: 0.18, tomate: 0.1 } },
  { chave: "quatroqueijos", nome: "Pizza Quatro queijos", categoria: "Pizzas", preco: 5990, pop: 5, ficha: { farinha: 0.3, mucarela: 0.3, tomate: 0.08 } },
  { chave: "burger", nome: "X-Burger artesanal", categoria: "Lanches", preco: 3490, pop: 8, ficha: { pao: 1, carne_moida: 0.16, mucarela: 0.04 } },
  { chave: "smash", nome: "Smash duplo", categoria: "Lanches", preco: 3890, pop: 6, ficha: { pao: 1, carne_moida: 0.2, mucarela: 0.05 } },
  { chave: "refri", nome: "Refrigerante lata", categoria: "Bebidas", preco: 700, pop: 14, ficha: { refri: 1 } },
  { chave: "suco", nome: "Suco natural", categoria: "Bebidas", preco: 1200, pop: 8 },
  { chave: "agua", nome: "Água mineral", categoria: "Bebidas", preco: 500, pop: 7 },
  { chave: "cerveja", nome: "Cerveja long neck", categoria: "Bebidas", preco: 1400, pop: 9, ficha: { cerveja: 1 } },
  { chave: "caipirinha", nome: "Caipirinha de limão", categoria: "Bebidas", preco: 2400, pop: 5, ficha: { limao: 0.1 } },
  { chave: "suco_caju", nome: "Suco de caju (sazonal)", categoria: "Bebidas", preco: 1300, pop: 0, ativo: false },
  { chave: "petit", nome: "Petit gâteau", categoria: "Sobremesas", preco: 2690, pop: 5, ficha: { chocolate: 0.06 } },
  { chave: "pudim", nome: "Pudim de leite", categoria: "Sobremesas", preco: 1690, pop: 4, ficha: { leite_cond: 0.25 } },
  { chave: "sorvete", nome: "Taça de sorvete", categoria: "Sobremesas", preco: 1890, pop: 3 },
];

const CLIENTES = [
  { nome: "Mariana Costa", email: "mariana.costa@example.com", endereco: "Rua das Palmeiras, 120 — Centro" },
  { nome: "Rafael Almeida", email: "rafael.almeida@example.com", endereco: "Av. Brasil, 1450, ap 32 — Jardim América" },
  { nome: "Beatriz Souza", endereco: "Rua Sete de Setembro, 88 — Centro" },
  { nome: "Lucas Ferreira", email: "lucas.f@example.com", endereco: "Rua do Comércio, 301 — Vila Nova" },
  { nome: "Camila Rocha", endereco: "Rua Ipê Amarelo, 15 — Bosque" },
  { nome: "Thiago Martins", email: "thiago.martins@example.com" },
  { nome: "Juliana Lima", endereco: "Av. Paulista, 900, sala 4 — Bela Vista" },
  { nome: "Pedro Henrique Dias" },
  { nome: "Fernanda Gomes", email: "fernanda.gomes@example.com", endereco: "Rua Aurora, 77 — Santa Cecília" },
  { nome: "Gustavo Ribeiro" },
  { nome: "Larissa Carvalho", endereco: "Rua Harmonia, 410 — Vila Madalena" },
  { nome: "Bruno Teixeira", email: "bruno.t@example.com" },
  { nome: "Aline Barbosa", endereco: "Alameda Santos, 52 — Jardins" },
  { nome: "Empresa Alfa Ltda", email: "financeiro@example.com", endereco: "Av. Industrial, 2000 — Distrito", documento: "11.222.333/0001-81", observacao: "Convênio de refeições: faturamento mensal." },
];

// ---------- Aleatoriedade reproduzível ----------

function criarAleatorio(semente: number) {
  let s = semente >>> 0;
  const rand = () => {
    s += 0x6d2b79f5;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    rand,
    entre: (a: number, b: number) => a + rand() * (b - a),
    inteiro: (a: number, b: number) => Math.floor(a + rand() * (b - a + 1)),
    chance: (p: number) => rand() < p,
    ponderado<T>(itens: T[], peso: (t: T) => number): T {
      const total = itens.reduce((s, i) => s + peso(i), 0);
      let r = rand() * total;
      for (const i of itens) {
        r -= peso(i);
        if (r <= 0) return i;
      }
      return itens[itens.length - 1];
    },
  };
}

const telefone = (r: ReturnType<typeof criarAleatorio>) =>
  `(11) 9${r.inteiro(6000, 9999)}-${String(r.inteiro(0, 9999)).padStart(4, "0")}`;

// ---------- Limpeza ----------

export async function limparDemosAntigas() {
  const limite = new Date(Date.now() - HORAS_VIDA_DEMO * 36e5);
  const antigos = await db.restaurante.findMany({
    where: { demo: true, criadoEm: { lt: limite } },
    select: { id: true },
    take: 25,
  });
  if (!antigos.length) return;
  const ids = antigos.map((r) => r.id);
  // Ordem importa: algumas FKs são RESTRICT (pagamento→caixa, item→produto, caixa→usuário).
  await db.$transaction([
    db.pagamento.deleteMany({ where: { pedido: { restauranteId: { in: ids } } } }),
    db.itemPedido.deleteMany({ where: { pedido: { restauranteId: { in: ids } } } }),
    db.pedido.deleteMany({ where: { restauranteId: { in: ids } } }),
    db.caixa.deleteMany({ where: { restauranteId: { in: ids } } }),
    db.restaurante.deleteMany({ where: { id: { in: ids } } }),
  ]);
}

// ---------- Geração ----------

type Item = Prisma.ItemPedidoCreateManyInput;
type Pag = Prisma.PagamentoCreateManyInput;

export async function criarRestauranteDemo() {
  const recentes = await db.restaurante.count({
    where: { demo: true, criadoEm: { gte: new Date(Date.now() - 36e5) } },
  });
  if (recentes >= LIMITE_DEMOS_POR_HORA) {
    throw new ErroNegocio("Muitas demonstrações abertas agora. Tente novamente em alguns minutos.");
  }
  // Mesmo plano do teste grátis: a demonstração mostra tudo o que o sistema faz.
  const plano = await planoDoTeste();
  if (!plano) throw new ErroNegocio("Nenhum plano cadastrado. Rode `npm run db:seed` e tente de novo.");

  const r = criarAleatorio(Date.now() ^ randomBytes(4).readUInt32LE(0));
  const agora = new Date();
  const hoje = chaveDia(agora);
  const restauranteId = randomUUID();
  const usuarioId = randomUUID();
  const sufixo = randomBytes(5).toString("hex");
  const emLocal = (chave: string, horas: number) => new Date(inicioDaChave(chave).getTime() + horas * 36e5);

  // Catálogo com ids próprios (permite createMany em lote)
  const categoriaId = Object.fromEntries(CATEGORIAS.map((c) => [c, randomUUID()])) as Record<NomeCategoria, string>;
  const produtos = PRODUTOS.map((p) => ({ ...p, id: randomUUID() }));
  const insumoId = Object.fromEntries(INSUMOS.map((i) => [i.chave, randomUUID()]));
  const clientes = CLIENTES.map((c, i) => ({ ...c, id: randomUUID(), peso: 1 / (i + 1.5), telefone: telefone(r) }));
  // 8 mesas no salão e 4 na varanda, com lugares variados (mapa de mesas mais realista)
  const LUGARES = [4, 4, 2, 4, 6, 4, 2, 4, 4, 4, 2, 6];
  const mesas = LUGARES.map((lugares, i) => ({ id: randomUUID(), numero: i + 1, lugares, area: i < 8 ? "Salão" : "Varanda" }));

  const vendaveis = produtos.filter((p) => p.ativo !== false);
  const principais = vendaveis.filter((p) => !["Bebidas", "Sobremesas"].includes(p.categoria));
  const bebidas = vendaveis.filter((p) => p.categoria === "Bebidas");
  const sobremesas = vendaveis.filter((p) => p.categoria === "Sobremesas");

  const pedidos: Prisma.PedidoCreateManyInput[] = [];
  const itens: Item[] = [];
  const pagamentos: Pag[] = [];
  const caixas: Prisma.CaixaCreateManyInput[] = [];
  const movimentos: Prisma.MovimentoCaixaCreateManyInput[] = [];
  const consumo7d: Record<string, number> = {};
  let numero = 0;

  const formas: [FormaPagamento, number][] = [
    ["PIX", 38],
    ["CREDITO", 27],
    ["DEBITO", 18],
    ["DINHEIRO", 10],
    ["VALE_REFEICAO", 7],
  ];
  const sortearForma = () => r.ponderado(formas, (f) => f[1])[0];

  function montarItens(pedidoId: string, tipo: TipoPedido, recente: boolean) {
    const escolhidos: { p: (typeof produtos)[number]; q: number }[] = [];
    const pessoas = tipo === "MESA" ? r.inteiro(1, 4) : r.inteiro(1, 2);
    const nPrincipais = Math.max(1, Math.round(pessoas * r.entre(0.6, 1)));
    for (let i = 0; i < nPrincipais; i++) {
      const p = r.ponderado(principais, (x) =>
        x.pop * (recente && x.emAlta ? 1.5 : 1) * (tipo === "DELIVERY" && ["Pizzas", "Lanches"].includes(x.categoria) ? 1.8 : 1),
      );
      const ja = escolhidos.find((e) => e.p.id === p.id);
      if (ja) ja.q += 1;
      else escolhidos.push({ p, q: 1 });
    }
    if (r.chance(0.82)) escolhidos.push({ p: r.ponderado(bebidas, (x) => x.pop), q: r.inteiro(1, Math.max(1, pessoas)) });
    if (r.chance(tipo === "MESA" ? 0.25 : 0.1)) escolhidos.push({ p: r.ponderado(sobremesas, (x) => x.pop), q: 1 });
    let total = 0;
    for (const { p, q } of escolhidos) {
      itens.push({ id: randomUUID(), pedidoId, produtoId: p.id, quantidade: q, precoUnitCentavos: p.preco });
      total += p.preco * q;
      if (recente && p.ficha) for (const [ins, qtd] of Object.entries(p.ficha)) consumo7d[ins] = (consumo7d[ins] ?? 0) + qtd * q;
    }
    return total;
  }

  function registrarPagamento(pedidoId: string, caixaId: string, total: number, quando: Date) {
    if (r.chance(0.1) && total > 4000) {
      const parte = Math.round((total * r.entre(0.3, 0.6)) / 100) * 100;
      pagamentos.push({ id: randomUUID(), pedidoId, caixaId, forma: sortearForma(), valorCentavos: parte, criadoEm: quando });
      pagamentos.push({ id: randomUUID(), pedidoId, caixaId, forma: sortearForma(), valorCentavos: total - parte, criadoEm: quando });
    } else {
      pagamentos.push({ id: randomUUID(), pedidoId, caixaId, forma: sortearForma(), valorCentavos: total, criadoEm: quando });
    }
  }

  function sortearOrigem(tipo: TipoPedido) {
    if (tipo === "MESA") return { mesaId: r.ponderado(mesas, () => 1).id, clienteId: null, clienteNome: null };
    const vincula = tipo === "DELIVERY" ? r.chance(0.85) : r.chance(0.25);
    if (!vincula) return { mesaId: null, clienteId: null, clienteNome: tipo === "BALCAO" && r.chance(0.3) ? "Cliente balcão" : null };
    const c = r.ponderado(clientes.slice(0, -1), (x) => x.peso);
    return { mesaId: null, clienteId: c.id, clienteNome: c.nome };
  }

  const sortearTipo = (): TipoPedido => r.ponderado<TipoPedido>(["MESA", "BALCAO", "DELIVERY"], (t) => ({ MESA: 55, BALCAO: 25, DELIVERY: 20 })[t]);
  const BASE_SEMANA = [34, 15, 19, 21, 25, 37, 43]; // dom..sáb

  // ----- Histórico: um caixa por dia, pedidos no almoço e no jantar -----
  for (let d = DIAS_HISTORICO; d >= 1; d--) {
    const dia = somarDiasChave(hoje, -d);
    const tendencia = 0.86 + 0.26 * ((DIAS_HISTORICO - d) / DIAS_HISTORICO);
    const qtd = Math.round(BASE_SEMANA[diaDaSemana(dia)] * tendencia * r.entre(0.85, 1.15));
    const caixaId = randomUUID();
    const recente = d <= 7;
    let dinheiro = 0;
    for (let k = 0; k < qtd; k++) {
      const almoco = r.chance(0.55);
      const criadoEm = emLocal(dia, almoco ? r.entre(11.2, 15) : r.entre(18.5, 22.8));
      const pedidoId = randomUUID();
      const tipo = sortearTipo();
      const cancelado = r.chance(0.025);
      const total = montarItens(pedidoId, tipo, recente);
      const fechadoEm = new Date(criadoEm.getTime() + r.inteiro(20, 75) * 6e4);
      pedidos.push({
        id: pedidoId,
        restauranteId,
        numero: ++numero,
        tipo,
        status: cancelado ? "CANCELADO" : "PAGO",
        ...sortearOrigem(tipo),
        usuarioId,
        criadoEm,
        fechadoEm,
        statusEm: fechadoEm,
      });
      if (!cancelado) {
        const antes = pagamentos.length;
        registrarPagamento(pedidoId, caixaId, total, fechadoEm);
        for (const p of pagamentos.slice(antes)) if (p.forma === "DINHEIRO") dinheiro += p.valorCentavos;
      }
    }
    const abertura = 20000;
    let saldoMov = 0;
    if (r.chance(0.12)) {
      const v = r.inteiro(5, 10) * 1000;
      saldoMov += v;
      movimentos.push({ id: randomUUID(), caixaId, tipo: "SUPRIMENTO" as TipoMovimento, valorCentavos: v, motivo: "Reforço de troco", criadoEm: emLocal(dia, 12) });
    }
    if (dinheiro > 30000 && r.chance(0.6)) {
      const v = Math.round((dinheiro * 0.6) / 1000) * 1000;
      saldoMov -= v;
      movimentos.push({ id: randomUUID(), caixaId, tipo: "SANGRIA" as TipoMovimento, valorCentavos: v, motivo: "Depósito bancário", criadoEm: emLocal(dia, 16) });
    }
    const esperado = abertura + dinheiro + saldoMov;
    const diferenca = r.ponderado([0, 0, 0, 0, 0, 0, 0, -500, -1000, 200, -250], () => 1);
    caixas.push({
      id: caixaId,
      restauranteId,
      usuarioId,
      abertoEm: emLocal(dia, 10.5),
      fechadoEm: emLocal(dia, 23.6),
      valorAberturaCentavos: abertura,
      valorFechamentoCentavos: Math.max(0, esperado + diferenca),
    });
  }

  // ----- Hoje: caixa aberto, vendas até agora e comandas em andamento -----
  const horaLocal = (agora.getTime() - inicioDaChave(hoje).getTime()) / 36e5;
  const caixaHoje = randomUUID();
  const aberturaHoje = emLocal(hoje, Math.max(0, Math.min(10.5, horaLocal - 2)));
  caixas.push({ id: caixaHoje, restauranteId, usuarioId, abertoEm: aberturaHoje, valorAberturaCentavos: 20000 });
  movimentos.push({ id: randomUUID(), caixaId: caixaHoje, tipo: "SUPRIMENTO", valorCentavos: 5000, motivo: "Troco extra", criadoEm: new Date(aberturaHoje.getTime() + 20 * 6e4) });

  const inicioVendas = Math.max(aberturaHoje.getTime() + 30 * 6e4, horaLocal > 11.5 ? emLocal(hoje, 11.2).getTime() : 0);
  const fimVendas = agora.getTime() - 25 * 6e4;
  const fracaoDia = Math.min(1, Math.max(0, (horaLocal - 11) / 12));
  const qtdHoje = fimVendas > inicioVendas ? Math.max(3, Math.round(BASE_SEMANA[diaDaSemana(hoje)] * 1.12 * fracaoDia)) : 0;
  for (let k = 0; k < qtdHoje; k++) {
    const criadoEm = new Date(r.entre(inicioVendas, fimVendas));
    const pedidoId = randomUUID();
    const tipo = sortearTipo();
    const total = montarItens(pedidoId, tipo, true);
    const fechadoEm = new Date(Math.min(agora.getTime() - 6e4, criadoEm.getTime() + r.inteiro(15, 50) * 6e4));
    pedidos.push({ id: pedidoId, restauranteId, numero: 0, tipo, status: "PAGO", ...sortearOrigem(tipo), usuarioId, criadoEm, fechadoEm, statusEm: fechadoEm });
    registrarPagamento(pedidoId, caixaHoje, total, fechadoEm);
  }
  const porChave = Object.fromEntries(produtos.map((p) => [p.chave, p]));
  const abertos: {
    tipo: TipoPedido;
    status: StatusPedido;
    min: number;
    mesa?: number;
    pessoas?: number;
    /** Minutos desde que a mesa pediu a conta. */
    conta?: number;
    cliente?: number;
    itens: [string, number, string?][];
    pago?: number;
  }[] = [
    { tipo: "DELIVERY", status: "ABERTO", min: 2, cliente: 0, itens: [["burger", 2], ["refri", 2]] },
    { tipo: "MESA", status: "ABERTO", min: 5, mesa: 7, pessoas: 2, itens: [["margherita", 1], ["refri", 2], ["agua", 1]] },
    { tipo: "BALCAO", status: "EM_PREPARO", min: 12, cliente: 1, itens: [["bolonhesa", 1, "Sem queijo ralado"], ["suco", 1]] },
    { tipo: "MESA", status: "EM_PREPARO", min: 38, mesa: 3, pessoas: 2, itens: [["picanha", 1, "Ao ponto"], ["cerveja", 3], ["caipirinha", 1]] },
    { tipo: "MESA", status: "PRONTO", min: 21, mesa: 12, pessoas: 5, itens: [["parmegiana", 2], ["calabresa", 1], ["agua", 2], ["refri", 3]] },
    {
      tipo: "MESA",
      status: "ENTREGUE",
      min: 55,
      mesa: 5,
      pessoas: 4,
      conta: 4,
      itens: [["lasanha", 1], ["risoto", 1], ["frango", 1], ["cerveja", 4], ["petit", 2]],
      pago: 6000,
    },
    { tipo: "MESA", status: "ENTREGUE", min: 26, mesa: 10, pessoas: 3, itens: [["smash", 2], ["burger", 1], ["cerveja", 3]] },
  ];
  for (const a of abertos) {
    const pedidoId = randomUUID();
    const criadoEm = new Date(agora.getTime() - a.min * 6e4);
    const cliente = a.cliente !== undefined ? clientes[a.cliente] : null;
    pedidos.push({
      id: pedidoId,
      restauranteId,
      numero: 0,
      tipo: a.tipo,
      status: a.status,
      mesaId: a.mesa ? mesas[a.mesa - 1].id : null,
      pessoas: a.pessoas ?? null,
      taxaServico: a.tipo === "MESA" ? TAXA_SERVICO : 0,
      contaPedidaEm: a.conta ? new Date(agora.getTime() - a.conta * 6e4) : null,
      clienteId: cliente?.id ?? null,
      clienteNome: cliente?.nome ?? null,
      usuarioId,
      criadoEm,
      // Há quanto tempo está na etapa atual: parte do tempo total (alguns passam da meta, para o quadro mostrar o SLA).
      statusEm: a.status === "ABERTO" ? criadoEm : new Date(agora.getTime() - Math.round(a.min * 0.6) * 6e4),
    });
    for (const [chave, q, obs] of a.itens) {
      itens.push({ id: randomUUID(), pedidoId, produtoId: porChave[chave].id, quantidade: q, precoUnitCentavos: porChave[chave].preco, observacao: obs ?? null });
    }
    if (a.pago) pagamentos.push({ id: randomUUID(), pedidoId, caixaId: caixaHoje, forma: "PIX", valorCentavos: a.pago, criadoEm: new Date(agora.getTime() - 8 * 6e4) });
  }
  // numeração cronológica dos pedidos de hoje (pagos e em andamento)
  pedidos
    .filter((p) => p.numero === 0)
    .sort((a, b) => +new Date(a.criadoEm!) - +new Date(b.criadoEm!))
    .forEach((p) => (p.numero = ++numero));

  // ----- Estoque calibrado pelo consumo real dos últimos 7 dias -----
  const insumos = INSUMOS.map((i) => {
    const porDia = (consumo7d[i.chave] ?? 0) / 7;
    const casas = i.unidade === "un" ? 0 : 1;
    const arred = (v: number) => Math.round(v * 10 ** casas) / 10 ** casas;
    return {
      id: insumoId[i.chave],
      restauranteId,
      nome: i.nome,
      unidade: i.unidade,
      quantidade: porDia ? arred(porDia * i.coberturaDias) : 10,
      // mínimo = 3 dias de consumo (o alerta dispara com folga para comprar)
      estoqueMinimo: porDia ? Math.max(arred(porDia * 3), i.unidade === "un" ? 1 : 0.1) : 2,
      // custo por unidade: com ele o cardápio mostra o lucro por prato (filé, picanha e refrigerante acima da meta)
      custo: i.custo ?? null,
    };
  });

  // ----- Contas a pagar e a receber -----
  const venc = (dias: number) => dataCivil(somarDiasChave(hoje, dias));
  const pagoHa = (dias: number) => emLocal(somarDiasChave(hoje, -dias), 10);
  const alfa = clientes[clientes.length - 1];
  const contas: Omit<Prisma.LancamentoCreateManyInput, "restauranteId">[] = [
    { tipo: "PAGAR", descricao: "Laticínios — NF 4471", categoria: "Fornecedores", contraparte: "Laticínios Serra Azul", valorCentavos: 112000, vencimento: venc(-2) },
    { tipo: "PAGAR", descricao: "Gás GLP (2 botijões P45)", categoria: "Energia, água e gás", contraparte: "Gás Rápido", valorCentavos: 42000, vencimento: venc(-1) },
    { tipo: "PAGAR", descricao: "Carnes — NF 9912", categoria: "Fornecedores", contraparte: "Frigorífico Boi Bom", valorCentavos: 324000, vencimento: venc(0) },
    { tipo: "PAGAR", descricao: "Hortifruti da semana", categoria: "Fornecedores", contraparte: "Sacolão Verde Vida", valorCentavos: 68000, vencimento: venc(0) },
    { tipo: "PAGAR", descricao: "Bebidas — pedido quinzenal", categoria: "Fornecedores", contraparte: "Distribuidora Gelada", valorCentavos: 251500, vencimento: venc(0) },
    { tipo: "PAGAR", descricao: "Energia elétrica", categoria: "Energia, água e gás", contraparte: "Concessionária de energia", valorCentavos: 187000, vencimento: venc(3) },
    { tipo: "PAGAR", descricao: "Folha de pagamento", categoria: "Folha de pagamento", valorCentavos: 1420000, vencimento: venc(5) },
    { tipo: "PAGAR", descricao: "Aluguel do salão", categoria: "Aluguel", contraparte: "Imobiliária Central", valorCentavos: 850000, vencimento: venc(8) },
    { tipo: "PAGAR", descricao: "Internet e telefone", categoria: "Serviços", valorCentavos: 18990, vencimento: venc(10) },
    { tipo: "PAGAR", descricao: "Simples Nacional (DAS)", categoria: "Impostos", valorCentavos: 295000, vencimento: venc(19) },
    { tipo: "PAGAR", descricao: "Manutenção da coifa", categoria: "Manutenção", contraparte: "Refrigeração Polar", valorCentavos: 65000, vencimento: venc(15) },
    { tipo: "PAGAR", descricao: "Aluguel do salão", categoria: "Aluguel", contraparte: "Imobiliária Central", valorCentavos: 850000, vencimento: venc(-22), pagoEm: pagoHa(22) },
    { tipo: "PAGAR", descricao: "Folha de pagamento", categoria: "Folha de pagamento", valorCentavos: 1395000, vencimento: venc(-25), pagoEm: pagoHa(25) },
    { tipo: "PAGAR", descricao: "Carnes — NF 9750", categoria: "Fornecedores", contraparte: "Frigorífico Boi Bom", valorCentavos: 298000, vencimento: venc(-7), pagoEm: pagoHa(7) },
    { tipo: "PAGAR", descricao: "Energia elétrica", categoria: "Energia, água e gás", contraparte: "Concessionária de energia", valorCentavos: 179500, vencimento: venc(-27), pagoEm: pagoHa(28) },
    { tipo: "RECEBER", descricao: "Repasse iFood — semana anterior", categoria: "Repasse de delivery", contraparte: "iFood", valorCentavos: 438000, vencimento: venc(0) },
    { tipo: "RECEBER", descricao: "Vendas a prazo (fiado)", categoria: "Vendas a prazo", clienteId: clientes[7].id, contraparte: clientes[7].nome, valorCentavos: 32000, vencimento: venc(-5) },
    { tipo: "RECEBER", descricao: "Convênio de refeições — novembro", categoria: "Convênios", clienteId: alfa.id, contraparte: alfa.nome, valorCentavos: 264000, vencimento: venc(4) },
    { tipo: "RECEBER", descricao: "Repasse iFood — semana atual", categoria: "Repasse de delivery", contraparte: "iFood", valorCentavos: 410000, vencimento: venc(7) },
    { tipo: "RECEBER", descricao: "Encomenda: buffet de aniversário", categoria: "Eventos", clienteId: clientes[2].id, contraparte: clientes[2].nome, valorCentavos: 180000, vencimento: venc(9) },
    { tipo: "RECEBER", descricao: "Repasse iFood — semana retrasada", categoria: "Repasse de delivery", contraparte: "iFood", valorCentavos: 402500, vencimento: venc(-7), pagoEm: pagoHa(7) },
    { tipo: "RECEBER", descricao: "Convênio de refeições — outubro", categoria: "Convênios", clienteId: alfa.id, contraparte: alfa.nome, valorCentavos: 251000, vencimento: venc(-26), pagoEm: pagoHa(25) },
  ];
  const lancamentos: Prisma.LancamentoCreateManyInput[] = contas.map((l) => ({ ...l, id: randomUUID(), restauranteId }));

  // ----- Grava tudo numa transação -----
  const emLotes = async <T,>(dados: T[], gravar: (lote: T[]) => Promise<unknown>, tamanho = 1000) => {
    for (let i = 0; i < dados.length; i += tamanho) await gravar(dados.slice(i, i + tamanho));
  };
  const senhaHash = await bcrypt.hash(randomBytes(24).toString("base64url"), 8);

  await db.$transaction(
    async (tx) => {
      await tx.restaurante.create({
        data: {
          id: restauranteId,
          nome: "Cantina Sabor da Casa",
          demo: true,
          taxaServico: TAXA_SERVICO,
          // Cardápio digital já publicado: o visitante abre o link e faz um pedido de teste.
          slug: `demo-${sufixo}`,
          deliveryAtivo: true,
          pedidoMinimo: 2000,
          tempoPreparo: 25,
          bairrosEntrega: {
            create: [
              { nome: "Centro", taxaCentavos: 500, tempoMin: 15 },
              { nome: "Jardim América", taxaCentavos: 700, tempoMin: 20 },
              { nome: "Vila Nova", taxaCentavos: 900, tempoMin: 25 },
              { nome: "Bela Vista", taxaCentavos: 0, tempoMin: 15 },
            ],
          },
          assinatura: {
            create: { planoId: plano.id, status: "TRIAL", fimTrial: new Date(Date.now() + 2 * 864e5) },
          },
          usuarios: {
            create: { id: usuarioId, nome: "Visitante", email: `demo-${sufixo}@demo.invalid`, senhaHash, papel: "DONO" },
          },
        },
      });
      await tx.categoria.createMany({
        data: CATEGORIAS.map((nome, ordem) => ({ id: categoriaId[nome], restauranteId, nome, ordem })),
      });
      await tx.produto.createMany({
        data: produtos.map((p) => ({
          id: p.id,
          restauranteId,
          categoriaId: categoriaId[p.categoria],
          nome: p.nome,
          descricao: p.descricao ?? null,
          precoCentavos: p.preco,
          ativo: p.ativo !== false,
        })),
      });
      await tx.insumo.createMany({ data: insumos });
      await tx.fichaTecnicaItem.createMany({
        data: produtos.flatMap((p) =>
          Object.entries(p.ficha ?? {}).map(([ins, quantidade]) => ({ produtoId: p.id, insumoId: insumoId[ins], quantidade })),
        ),
      });
      await tx.cliente.createMany({
        data: clientes.map((c) => ({
          id: c.id,
          restauranteId,
          nome: c.nome,
          telefone: c.telefone,
          email: c.email ?? null,
          endereco: c.endereco ?? null,
          documento: c.documento ?? null,
          observacao: c.observacao ?? null,
          criadoEm: new Date(agora.getTime() - r.inteiro(5, 90) * 864e5),
        })),
      });
      await tx.mesa.createMany({ data: mesas.map((m) => ({ ...m, restauranteId })) });
      await tx.caixa.createMany({ data: caixas });
      await emLotes(pedidos, (lote) => tx.pedido.createMany({ data: lote }));
      await emLotes(itens, (lote) => tx.itemPedido.createMany({ data: lote }));
      await emLotes(pagamentos, (lote) => tx.pagamento.createMany({ data: lote }));
      await tx.movimentoCaixa.createMany({ data: movimentos });
      await tx.lancamento.createMany({ data: lancamentos });
    },
    { timeout: 60_000, maxWait: 10_000 },
  );

  return { usuarioId, restauranteId, nome: "Visitante" };
}
