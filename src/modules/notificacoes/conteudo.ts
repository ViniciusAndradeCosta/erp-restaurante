import "server-only";
import { db } from "@/lib/db";
import { chaveDia, dataCivil, inicioDaChave, somarDiasChave } from "@/lib/datas";
import { chaveData, chaveSemana, numero, reais } from "@/lib/formato";
import { margensDoCardapio } from "@/modules/cardapio/margens";
import { pctCmv } from "@/modules/cardapio/lucro";
import { qtd } from "@/modules/estoque/regras";
import { temRecurso } from "@/modules/planos/recursos";
import { FLUXO, MINUTOS_ATRASO } from "@/modules/vendas/regras";

/** Base dos links enviados (e-mail, WhatsApp, celular). */
export const urlApp = (caminho = "/app") => `${(process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "")}${caminho}`;

export type Resumo = {
  restaurante: string;
  /** "2026-12-02" */
  dia: string;
  /** "quarta-feira, 02/12/2026" */
  diaTexto: string;
  faturamento: number;
  pedidos: number;
  ticket: number;
  cancelados: number;
  maisVendidos: { nome: string; quantidade: number }[];
  estoqueBaixo: string[];
  /** Contas a pagar que vencem no dia seguinte (financeiro no plano). */
  contasAmanha: { quantidade: number; total: number } | null;
  /** Lucro por prato no plano. */
  margem: { cmvMedio: number | null; meta: number; acima: string[] } | null;
};

/** Números do dia `dia` (chave local "AAAA-MM-DD") para o resumo diário. */
export async function resumoDoDia(restauranteId: string, dia: string, recursos: readonly string[]): Promise<Resumo> {
  const de = inicioDaChave(dia);
  const ate = inicioDaChave(somarDiasChave(dia, 1));
  const financeiro = temRecurso(recursos, "financeiro");
  const lucro = temRecurso(recursos, "lucro_prato");
  const [restaurante, pagamentos, pedidos, cancelados, vendas, insumos, contas, margens] = await Promise.all([
    db.restaurante.findUnique({ where: { id: restauranteId }, select: { nome: true } }),
    db.pagamento.aggregate({ _sum: { valorCentavos: true }, where: { pedido: { restauranteId }, criadoEm: { gte: de, lt: ate } } }),
    db.pedido.count({ where: { restauranteId, status: "PAGO", fechadoEm: { gte: de, lt: ate } } }),
    db.pedido.count({ where: { restauranteId, status: "CANCELADO", fechadoEm: { gte: de, lt: ate } } }),
    db.itemPedido.groupBy({
      by: ["produtoId"],
      _sum: { quantidade: true },
      where: { pedido: { restauranteId, status: "PAGO", fechadoEm: { gte: de, lt: ate } } },
      orderBy: { _sum: { quantidade: "desc" } },
      take: 3,
    }),
    db.insumo.findMany({
      where: { restauranteId, quantidade: { lte: db.insumo.fields.estoqueMinimo } },
      select: { nome: true },
      orderBy: { nome: "asc" },
    }),
    financeiro
      ? db.lancamento.aggregate({
          _sum: { valorCentavos: true },
          _count: true,
          where: { restauranteId, tipo: "PAGAR", pagoEm: null, vencimento: dataCivil(somarDiasChave(dia, 1)) },
        })
      : null,
    lucro ? margensDoCardapio(restauranteId) : null,
  ]);
  const nomes = new Map(
    (await db.produto.findMany({ where: { id: { in: vendas.map((v) => v.produtoId) } }, select: { id: true, nome: true } })).map(
      (p) => [p.id, p.nome],
    ),
  );
  const faturamento = pagamentos._sum.valorCentavos ?? 0;
  return {
    restaurante: restaurante?.nome ?? "Seu restaurante",
    dia,
    diaTexto: `${chaveSemana(dia)}, ${chaveData(dia)}`,
    faturamento,
    pedidos,
    ticket: pedidos ? Math.round(faturamento / pedidos) : 0,
    cancelados,
    maisVendidos: vendas.map((v) => ({ nome: nomes.get(v.produtoId) ?? "Produto removido", quantidade: v._sum.quantidade ?? 0 })),
    estoqueBaixo: insumos.map((i) => i.nome),
    contasAmanha: contas && contas._count ? { quantidade: contas._count, total: contas._sum.valorCentavos ?? 0 } : null,
    margem: margens ? { cmvMedio: margens.cmvMedio, meta: margens.meta, acima: margens.acimaDaMeta.map((p) => p.nome) } : null,
  };
}

const lista = (itens: string[], max = 3) => `${itens.slice(0, max).join(", ")}${itens.length > max ? ` e mais ${itens.length - max}` : ""}`;

/** Linhas do resumo, na ordem em que aparecem em todos os canais. */
export function linhasResumo(r: Resumo): string[] {
  const l = [
    `Faturamento: ${reais(r.faturamento)} em ${numero(r.pedidos)} ${r.pedidos === 1 ? "pedido" : "pedidos"}${r.pedidos ? ` (ticket médio ${reais(r.ticket)})` : ""}`,
  ];
  if (r.cancelados) l.push(`Cancelados: ${r.cancelados}`);
  if (r.maisVendidos.length) l.push(`Mais vendidos: ${r.maisVendidos.map((p) => `${p.nome} (${p.quantidade})`).join(", ")}`);
  if (r.margem?.cmvMedio != null) l.push(`CMV médio em 30 dias: ${pctCmv(r.margem.cmvMedio)} (meta ${r.margem.meta}%)`);
  if (r.margem?.acima.length) l.push(`Margem abaixo da meta: ${lista(r.margem.acima)}`);
  l.push(r.estoqueBaixo.length ? `Estoque abaixo do mínimo: ${lista(r.estoqueBaixo)}` : "Estoque: nada abaixo do mínimo");
  if (r.contasAmanha) l.push(`Amanhã vencem ${r.contasAmanha.quantidade} ${r.contasAmanha.quantidade === 1 ? "conta" : "contas"}: ${reais(r.contasAmanha.total)}`);
  return l;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** E-mail do resumo: texto simples e HTML leve (sem imagens, abre bem em qualquer cliente). */
export function emailResumo(r: Resumo) {
  const linhas = linhasResumo(r);
  const link = urlApp("/app");
  const assunto = `Resumo de ${chaveData(r.dia)} · ${r.restaurante}: ${reais(r.faturamento)}`;
  const texto = `${r.restaurante} · resumo de ${r.diaTexto}\n\n${linhas.map((x) => `• ${x}`).join("\n")}\n\nAbrir o painel: ${link}\n`;
  const html = `<!doctype html><html><body style="margin:0;background:#f5f5f4;font-family:Arial,Helvetica,sans-serif;color:#1c1917">
<div style="max-width:520px;margin:0 auto;padding:24px">
<p style="margin:0 0 4px;font-size:13px;color:#78716c">${esc(r.restaurante)} · ${esc(r.diaTexto)}</p>
<h1 style="margin:0 0 16px;font-size:22px">Faturamento: ${esc(reais(r.faturamento))}</h1>
<div style="background:#fff;border:1px solid #e7e5e4;border-radius:12px;padding:16px 20px">
${linhas.map((x) => `<p style="margin:0 0 10px;font-size:14px;line-height:1.5">${esc(x)}</p>`).join("\n")}
</div>
<p style="margin:20px 0"><a href="${link}" style="background:#1c1917;color:#fff;text-decoration:none;padding:10px 16px;border-radius:8px;font-size:14px">Abrir o painel</a></p>
<p style="font-size:12px;color:#a8a29e">Você recebe este resumo porque ele está ligado em Configurações › Notificações.</p>
</div></body></html>`;
  return { assunto, texto, html };
}

/** Parâmetros do template "resumo_diario": {{1}} restaurante, {{2}} dia, {{3}} faturamento, {{4}} resto do resumo. */
export function whatsappResumo(r: Resumo) {
  const [, ...resto] = linhasResumo(r);
  return [r.restaurante, chaveData(r.dia), `${reais(r.faturamento)} em ${r.pedidos} ${r.pedidos === 1 ? "pedido" : "pedidos"}`, resto.join(" · ")];
}

export type Alerta = {
  /** Identifica o aviso para não repetir (ex.: "estoque:<insumo>:2026-12-02"). */
  chave: string;
  titulo: string;
  corpo: string;
  url: string;
};

/** Avisos que valem um alerta agora. Cada um sai uma vez só por canal (ver envio.ts). */
export async function alertasAtivos(restauranteId: string, recursos: readonly string[], agora = new Date()): Promise<Alerta[]> {
  const hoje = chaveDia(agora);
  const financeiro = temRecurso(recursos, "financeiro");
  const sugestao = temRecurso(recursos, "sugestao_preco");
  const [insumos, atrasados, caixa, contas, margens] = await Promise.all([
    db.insumo.findMany({
      where: { restauranteId, quantidade: { lte: db.insumo.fields.estoqueMinimo } },
      select: { id: true, nome: true, unidade: true, quantidade: true },
    }),
    db.pedido.findMany({
      where: {
        restauranteId,
        status: { in: FLUXO.filter((s) => s === "ABERTO" || s === "EM_PREPARO") },
        criadoEm: { lt: new Date(agora.getTime() - MINUTOS_ATRASO * 6e4) },
      },
      select: { id: true, numero: true, criadoEm: true, mesa: { select: { numero: true } } },
      orderBy: { criadoEm: "asc" },
    }),
    db.caixa.findFirst({ where: { restauranteId, fechadoEm: null }, select: { id: true, abertoEm: true } }),
    financeiro
      ? db.lancamento.aggregate({
          _sum: { valorCentavos: true },
          _count: true,
          where: { restauranteId, tipo: "PAGAR", pagoEm: null, vencimento: { lte: dataCivil(hoje) } },
        })
      : null,
    sugestao ? margensDoCardapio(restauranteId) : null,
  ]);

  const alertas: Alerta[] = [];
  for (const i of insumos) {
    const q = Number(i.quantidade);
    alertas.push({
      chave: `estoque:${i.id}:${hoje}`,
      titulo: q <= 0 ? `${i.nome}: estoque esgotado` : `${i.nome} abaixo do mínimo`,
      corpo: q <= 0 ? "Produtos que usam este insumo podem faltar." : `Restam ${qtd(q, i.unidade)}. Hora de comprar.`,
      url: "/app/estoque",
    });
  }
  if (atrasados.length) {
    const p = atrasados[0];
    const min = Math.round((agora.getTime() - p.criadoEm.getTime()) / 6e4);
    alertas.push({
      chave: `atraso:${p.id}`,
      titulo: atrasados.length === 1 ? `Pedido #${p.numero} atrasado` : `${atrasados.length} pedidos atrasados`,
      corpo: `${p.mesa ? `Mesa ${p.mesa.numero}, ` : ""}#${p.numero} aguarda há ${min} min. Verifique a cozinha.`,
      url: `/app/pedidos/${p.id}`,
    });
  }
  if (caixa && agora.getTime() - caixa.abertoEm.getTime() > 14 * 36e5) {
    alertas.push({
      chave: `caixa:${caixa.id}`,
      titulo: "Caixa aberto há mais de 14 horas",
      corpo: "Feche o caixa do dia para conferir a gaveta.",
      url: "/app/caixa",
    });
  }
  if (contas?._count) {
    alertas.push({
      chave: `contas:${hoje}`,
      titulo: `${contas._count} ${contas._count === 1 ? "conta vence" : "contas vencem"} hoje ou já venceram`,
      corpo: `${reais(contas._sum.valorCentavos ?? 0)} a pagar.`,
      url: "/app/financeiro?filtro=hoje",
    });
  }
  for (const p of margens?.acimaDaMeta ?? []) {
    // Repete só quando o custo ou o preço mudam (não todo dia).
    alertas.push({
      chave: `margem:${p.id}:${p.preco}:${p.custo}`,
      titulo: `${p.nome}: CMV de ${pctCmv(p.cmv)}`,
      corpo: `Acima da meta de ${margens!.meta}%. Preço sugerido: ${reais(p.sugerido!)} (hoje ${reais(p.preco)}).`,
      url: "/app/cardapio?filtro=margem-baixa",
    });
  }
  return alertas;
}
