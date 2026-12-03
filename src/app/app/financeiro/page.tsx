import type { Metadata } from "next";
import { ArrowDownToLine, ArrowUpFromLine, CalendarClock, PiggyBank } from "lucide-react";
import { GraficoSaldo } from "@/components/charts/grafico-saldo";
import { PainelGrafico } from "@/components/charts/painel-grafico";
import { Badge } from "@/components/ui/badge";
import { CardFooter } from "@/components/ui/card";
import { KpiCard, PageHeader } from "@/components/ui/kpi";
import { TBody, TD, TH, THead, TR, Tabela } from "@/components/ui/tabela";
import { chaveDia } from "@/lib/datas";
import { chaveCurta, reais } from "@/lib/formato";
import { GESTAO } from "@/lib/papeis";
import { exigirRestaurante } from "@/lib/tenant";
import { PainelFinanceiro } from "@/modules/financeiro/components/painel-financeiro";
import { fluxoProjetado, listarLancamentos } from "@/modules/financeiro/queries";
import { convitesDeUpgrade } from "@/modules/planos/acesso";
import { ConviteUpgrade } from "@/modules/planos/components/convite-upgrade";
import { temRecurso } from "@/modules/planos/recursos";

export const metadata: Metadata = { title: "Financeiro" };

const FILTROS = ["abertos", "vencidos", "hoje", "semana", "pagos", "todos"] as const;

export default async function Financeiro({ searchParams }: { searchParams: Promise<{ tipo?: string; filtro?: string }> }) {
  const { restauranteId, plano } = await exigirRestaurante(GESTAO);
  if (!temRecurso(plano.recursos, "financeiro")) {
    const upgrade = await convitesDeUpgrade(plano.recursos);
    return (
      <div className="animate-enter">
        <PageHeader titulo="Financeiro" descricao="Contas a pagar e a receber, com fluxo de caixa projetado." />
        <ConviteUpgrade recurso="financeiro" plano={upgrade.financeiro} />
      </div>
    );
  }
  const sp = await searchParams;
  const [lancamentos, fluxo] = await Promise.all([listarLancamentos(restauranteId), fluxoProjetado(restauranteId)]);
  const hoje = chaveDia();
  const mes = hoje.slice(0, 7);

  const abertos = lancamentos.filter((l) => !l.pagoEm);
  const soma = (lista: typeof lancamentos) => lista.reduce((s, l) => s + l.valorCentavos, 0);
  const aPagar = abertos.filter((l) => l.tipo === "PAGAR");
  const aReceber = abertos.filter((l) => l.tipo === "RECEBER");
  const vencidas = aPagar.filter((l) => l.vencimento < hoje);
  const pagoMes = lancamentos.filter((l) => l.pagoEm && chaveDia(new Date(l.pagoEm)).startsWith(mes));

  const tipoInicial = sp.tipo === "PAGAR" || sp.tipo === "RECEBER" ? sp.tipo : "TODOS";
  const filtroInicial = (FILTROS as readonly string[]).includes(sp.filtro ?? "") ? (sp.filtro as (typeof FILTROS)[number]) : "abertos";

  return (
    <div className="animate-enter">
      <PageHeader titulo="Financeiro" descricao="Contas a pagar e a receber, com fluxo de caixa projetado." />

      <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Resumo financeiro">
        <KpiCard
          rotulo="A pagar em aberto"
          valor={reais(soma(aPagar))}
          icone={<ArrowUpFromLine />}
          destaque={vencidas.length ? "danger" : undefined}
          rodape={
            vencidas.length ? (
              <Badge tom="danger" ponto>
                {vencidas.length} vencida{vencidas.length > 1 ? "s" : ""} · {reais(soma(vencidas))}
              </Badge>
            ) : (
              `${aPagar.length} contas em aberto`
            )
          }
        />
        <KpiCard
          rotulo="A receber em aberto"
          valor={reais(soma(aReceber))}
          icone={<ArrowDownToLine />}
          rodape={`${aReceber.length} recebimentos previstos`}
        />
        <KpiCard
          rotulo="Movimentado no mês"
          valor={reais(soma(pagoMes.filter((l) => l.tipo === "RECEBER")) - soma(pagoMes.filter((l) => l.tipo === "PAGAR")))}
          icone={<CalendarClock />}
          rodape={`${reais(soma(pagoMes.filter((l) => l.tipo === "RECEBER")))} recebidos · ${reais(soma(pagoMes.filter((l) => l.tipo === "PAGAR")))} pagos`}
        />
        <KpiCard
          rotulo="Saldo projetado em 30 dias"
          valor={reais(fluxo.saldoFinal)}
          icone={<PiggyBank />}
          destaque={fluxo.primeiroNegativo ? "danger" : undefined}
          rodape={
            fluxo.primeiroNegativo ? (
              <Badge tom="danger" ponto className="h-auto py-0.5 whitespace-normal">
                Pior saldo: {reais(fluxo.minimo.valor)} em {chaveCurta(fluxo.minimo.chave)}
              </Badge>
            ) : (
              "Vendas previstas + contas lançadas"
            )
          }
        />
      </section>

      <PainelGrafico
        className="mb-6"
        titulo="Fluxo de caixa projetado"
        descricao="Saldo acumulado previsto dia a dia"
        grafico={<GraficoSaldo rotulo="Saldo acumulado projetado" dados={fluxo.pontos} />}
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
              {fluxo.pontos.map((p) => (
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
            Entradas: média de vendas do mesmo dia da semana (4 semanas) + contas a receber. Saídas: contas a pagar (vencidas
            entram hoje).
          </CardFooter>
        }
      />

      <PainelFinanceiro
        key={`${tipoInicial}-${filtroInicial}`}
        lancamentos={lancamentos}
        hoje={hoje}
        tipoInicial={tipoInicial}
        filtroInicial={filtroInicial}
      />
    </div>
  );
}
