import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardList, DollarSign, Receipt, ShoppingBag, TrendingUp, TriangleAlert } from "lucide-react";
import { BarrasRanking } from "@/components/charts/barras-ranking";
import { GraficoColunas } from "@/components/charts/grafico-colunas";
import { GraficoSaldo } from "@/components/charts/grafico-saldo";
import { PainelGrafico } from "@/components/charts/painel-grafico";
import { Badge } from "@/components/ui/badge";
import { Card, CardFooter, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";
import { KpiCard } from "@/components/ui/kpi";
import { TBody, TD, TH, THead, TR, Tabela } from "@/components/ui/tabela";
import { chaveCurta, dataExtenso, numero, reais, saudacao } from "@/lib/formato";
import { GESTAO, pode } from "@/lib/papeis";
import { exigirRestaurante } from "@/lib/tenant";
import { AcoesRapidas } from "@/modules/dashboard/components/acoes-rapidas";
import { ChecklistCard } from "@/modules/dashboard/components/checklist-card";
import { ContasDoDia } from "@/modules/dashboard/components/contas-do-dia";
import { EstoqueAlerta } from "@/modules/dashboard/components/estoque-alerta";
import { InsightsCard } from "@/modules/dashboard/components/insights-card";
import { LucroPratos } from "@/modules/dashboard/components/lucro-pratos";
import { dadosDashboard } from "@/modules/dashboard/queries";
import { convitesDeUpgrade } from "@/modules/planos/acesso";
import { ConviteUpgrade } from "@/modules/planos/components/convite-upgrade";
import { temRecurso } from "@/modules/planos/recursos";
import { STATUS_PEDIDO } from "@/modules/vendas/regras";

export const metadata: Metadata = { title: "Painel" };

export default async function Painel() {
  const s = await exigirRestaurante();
  const financeiro = temRecurso(s.plano.recursos, "financeiro");
  const fichaTecnica = temRecurso(s.plano.recursos, "ficha_tecnica");
  const gestao = pode(s.papel, GESTAO);
  // Custos e margens são da gestão (dono e gerente).
  const lucro = gestao && temRecurso(s.plano.recursos, "lucro_prato");
  const sugestao = gestao && temRecurso(s.plano.recursos, "sugestao_preco");
  const [d, upgrade] = await Promise.all([
    dadosDashboard(s.restauranteId, { financeiro, fichaTecnica, lucro, sugestao }),
    convitesDeUpgrade(s.plano.recursos),
  ]);
  const { kpis } = d;
  const total30 = d.serie.reduce((t, p) => t + p.valor, 0);
  const primeiroNome = s.nome.split(" ")[0];

  return (
    <div className="animate-enter">
      <div className="mb-6 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
            {saudacao()}, {primeiroNome}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground first-letter:uppercase">
            {dataExtenso(new Date())} · aqui está o resumo do seu restaurante
          </p>
        </div>
      </div>

      {gestao && <ChecklistCard passos={d.checklist} />}

      {/* KPIs */}
      <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Indicadores">
        <KpiCard
          rotulo="Faturamento do mês"
          valor={reais(kpis.faturamentoMes.valor)}
          delta={kpis.faturamentoMes.variacao}
          comparacao="vs. mesmo período do mês anterior"
          icone={<DollarSign />}
          tendencia={kpis.faturamentoMes.tendencia}
        />
        <KpiCard
          rotulo="Faturamento hoje"
          valor={reais(kpis.faturamentoHoje.valor)}
          delta={kpis.faturamentoHoje.variacao}
          comparacao="vs. ontem até este horário"
          icone={<TrendingUp />}
          rodape={
            <span className="tabular-nums">
              {numero(kpis.pedidosHoje.valor)} {kpis.pedidosHoje.valor === 1 ? "pedido pago" : "pedidos pagos"} hoje
            </span>
          }
        />
        <KpiCard
          rotulo="Ticket médio do mês"
          valor={reais(kpis.ticketMedio.valor)}
          delta={kpis.ticketMedio.variacao}
          comparacao="vs. mês anterior"
          icone={<Receipt />}
          tendencia={kpis.ticketMedio.tendencia}
        />
        <KpiCard
          rotulo="Pedidos em andamento"
          valor={numero(kpis.pedidosAbertos.total)}
          icone={kpis.pedidosAbertos.atrasados ? <TriangleAlert /> : <ClipboardList />}
          destaque={kpis.pedidosAbertos.atrasados ? "warning" : undefined}
          href="/app/pedidos"
          rodape={
            <span className="flex flex-wrap gap-1.5">
              {(["ABERTO", "EM_PREPARO", "PRONTO", "ENTREGUE"] as const).map((st) =>
                kpis.pedidosAbertos.porStatus[st] ? (
                  <Badge key={st} tom={STATUS_PEDIDO[st].tom}>
                    {kpis.pedidosAbertos.porStatus[st]} {STATUS_PEDIDO[st].rotulo.toLowerCase()}
                  </Badge>
                ) : null,
              )}
              {kpis.pedidosAbertos.atrasados > 0 && (
                <Badge tom="danger" ponto>
                  {kpis.pedidosAbertos.atrasados} atrasado{kpis.pedidosAbertos.atrasados > 1 ? "s" : ""}
                </Badge>
              )}
              {kpis.pedidosAbertos.total === 0 && <span>Nenhum pedido aberto agora</span>}
            </span>
          }
        />
      </section>

      {/* Faturamento + insights */}
      <div className="mb-6 grid gap-4 xl:grid-cols-12">
        <PainelGrafico
          className="xl:col-span-8"
          titulo="Faturamento diário"
          descricao="Últimos 30 dias, por data de recebimento"
          extra={
            <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span>
                Total: <strong className="font-semibold text-foreground tabular-nums">{reais(total30)}</strong>
              </span>
              <span>
                Média diária: <strong className="font-semibold text-foreground tabular-nums">{reais(Math.round(total30 / 30))}</strong>
              </span>
            </p>
          }
          grafico={
            <GraficoColunas
              rotulo="Faturamento diário dos últimos 30 dias"
              dados={d.serie.map((p) => ({
                chave: p.chave,
                rotulo: p.rotulo,
                detalhe: p.detalhe,
                valor: p.valor,
                parcial: p.parcial,
                extra: `${p.pedidos} ${p.pedidos === 1 ? "pedido" : "pedidos"}`,
              }))}
            />
          }
          tabela={
            <Tabela>
              <THead>
                <tr>
                  <TH>Dia</TH>
                  <TH className="text-right">Pedidos</TH>
                  <TH className="text-right">Faturamento</TH>
                </tr>
              </THead>
              <TBody>
                {[...d.serie].reverse().map((p) => (
                  <TR key={p.chave}>
                    <TD className="py-2">{p.parcial ? "Hoje (parcial)" : p.detalhe}</TD>
                    <TD className="py-2 text-right tabular-nums">{p.pedidos}</TD>
                    <TD className="py-2 text-right font-medium tabular-nums">{reais(p.valor)}</TD>
                  </TR>
                ))}
              </TBody>
            </Tabela>
          }
        />
        <InsightsCard className="xl:col-span-4" insights={d.insights} />
      </div>

      {/* Financeiro (fora do plano: convite de upgrade no lugar) */}
      {gestao && !financeiro && <ConviteUpgrade recurso="financeiro" plano={upgrade.financeiro} variante="faixa" className="mb-6" />}
      {gestao && financeiro && (
        <div className="mb-6 grid gap-4 xl:grid-cols-12">
          <PainelGrafico
            className="xl:col-span-8"
            titulo="Fluxo de caixa projetado"
            descricao="Saldo acumulado previsto para os próximos 30 dias"
            extra={
              <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2">
                <Resumo rotulo="Entradas previstas" valor={reais(d.fluxo.totalEntradas)} />
                <Resumo rotulo="Saídas lançadas" valor={`−${reais(d.fluxo.totalSaidas)}`} />
                <Resumo rotulo="Saldo em 30 dias" valor={reais(d.fluxo.saldoFinal)} forte />
                {d.fluxo.primeiroNegativo && (
                  <Badge tom="danger" ponto className="h-auto py-0.5 whitespace-normal">
                    Saldo negativo por {d.fluxo.diasNegativos === 1 ? "1 dia" : `${d.fluxo.diasNegativos} dias`} · pior:{" "}
                    {reais(d.fluxo.minimo.valor)} em {chaveCurta(d.fluxo.minimo.chave)}
                  </Badge>
                )}
              </div>
            }
            grafico={<GraficoSaldo rotulo="Saldo acumulado projetado" dados={d.fluxo.pontos} />}
            tabela={
              <Tabela>
                <THead>
                  <tr>
                    <TH>Dia</TH>
                    <TH className="text-right">Entradas</TH>
                    <TH className="text-right">Saídas</TH>
                    <TH className="text-right">Saldo acumulado</TH>
                  </tr>
                </THead>
                <TBody>
                  {d.fluxo.pontos.map((p) => (
                    <TR key={p.chave}>
                      <TD className="py-2">{p.detalhe}</TD>
                      <TD className="py-2 text-right tabular-nums">{reais(p.entradas)}</TD>
                      <TD className="py-2 text-right tabular-nums">{p.saidas ? `−${reais(p.saidas)}` : "—"}</TD>
                      <TD className="py-2 text-right font-medium tabular-nums">{reais(p.saldo)}</TD>
                    </TR>
                  ))}
                </TBody>
              </Tabela>
            }
            rodape={
              <CardFooter>
                Vendas previstas pela média do mesmo dia da semana nas últimas 4 semanas, mais contas lançadas. Recebimentos
                atrasados ficam de fora.
              </CardFooter>
            }
          />
          <div className="xl:col-span-4">
            <ContasDoDia
              hoje={d.hoje}
              pagar={d.contas.pagar.map(conta)}
              receber={d.contas.receber.map(conta)}
              totalPagar={d.contas.totalPagar}
              totalReceber={d.contas.totalReceber}
              quantidadePagar={d.contas.quantidadePagar}
              quantidadeReceber={d.contas.quantidadeReceber}
            />
          </div>
        </div>
      )}

      {/* Operação */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <AcoesRapidas caixaAberto={d.caixaAberto} />
        <Card className="flex flex-col">
          <CardHeader
            icone={<ShoppingBag />}
            titulo="Mais vendidos"
            descricao={d.maisVendidos.periodo === "hoje" ? "Hoje, em unidades" : "Últimos 7 dias, em unidades"}
          />
          <div className="flex-1 px-5 pb-5">
            {d.maisVendidos.itens.length === 0 ? (
              <EmptyState
                compacto
                icone={<ShoppingBag />}
                titulo="Nenhuma venda fechada ainda"
                descricao="Assim que os pedidos forem pagos, o ranking aparece aqui."
              />
            ) : (
              <BarrasRanking
                itens={d.maisVendidos.itens.map((p) => ({
                  id: p.id,
                  rotulo: p.nome,
                  valor: p.quantidade,
                  valorFormatado: `${numero(p.quantidade)} un.`,
                  href: `/app/cardapio?produto=${p.id}`,
                }))}
              />
            )}
          </div>
          {d.maisVendidos.itens.length > 0 && (
            <CardFooter>
              <Link href="/app/cardapio" className="font-medium text-foreground hover:text-primary">
                Ver cardápio completo →
              </Link>
            </CardFooter>
          )}
        </Card>
        {gestao && (
          <EstoqueAlerta
            itens={d.estoque.alerta}
            abaixoMinimo={d.estoque.abaixoMinimo}
            emAtencao={d.estoque.emAtencao}
            totalInsumos={d.estoque.totalInsumos}
            comCobertura={fichaTecnica}
          />
        )}
        {d.margens && <LucroPratos margens={d.margens} />}
      </div>
    </div>
  );
}

function conta(l: { id: string; descricao: string; contraparte: string | null; valorCentavos: number; chave: string }) {
  return { id: l.id, descricao: l.descricao, contraparte: l.contraparte, valorCentavos: l.valorCentavos, chave: l.chave };
}

function Resumo({ rotulo, valor, forte }: { rotulo: string; valor: string; forte?: boolean }) {
  return (
    <div>
      <p className="text-[11px] text-muted-foreground">{rotulo}</p>
      <p className={forte ? "text-sm font-semibold tabular-nums" : "text-sm font-medium tabular-nums"}>{valor}</p>
    </div>
  );
}
