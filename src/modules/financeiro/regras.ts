import type { TipoLancamento } from "@prisma/client";
import type { Tom } from "@/components/ui/estilos";
import { chaveCivil, somarDiasChave } from "@/lib/datas";
import { chaveData, chaveDiaMes, chaveSemana } from "@/lib/formato";

export type SituacaoLancamento = "pago" | "vencido" | "hoje" | "aberto";

export function situacao(l: { pagoEm: Date | null; vencimento: Date }, hoje: string): SituacaoLancamento {
  if (l.pagoEm) return "pago";
  const v = chaveCivil(l.vencimento);
  if (v < hoje) return "vencido";
  if (v === hoje) return "hoje";
  return "aberto";
}

export function rotuloSituacao(s: SituacaoLancamento, tipo: TipoLancamento): { rotulo: string; tom: Tom } {
  switch (s) {
    case "pago":
      return { rotulo: tipo === "PAGAR" ? "Pago" : "Recebido", tom: "success" };
    case "vencido":
      return { rotulo: tipo === "PAGAR" ? "Vencido" : "Atrasado", tom: "danger" };
    case "hoje":
      return { rotulo: "Vence hoje", tom: "warning" };
    default:
      return { rotulo: "Em aberto", tom: "neutral" };
  }
}

export const CATEGORIAS: Record<TipoLancamento, string[]> = {
  PAGAR: [
    "Fornecedores",
    "Folha de pagamento",
    "Aluguel",
    "Energia, água e gás",
    "Impostos",
    "Serviços",
    "Manutenção",
    "Marketing",
    "Outros",
  ],
  RECEBER: ["Repasse de delivery", "Convênios", "Eventos", "Vendas a prazo", "Outros"],
};

// ---------- Fluxo de caixa projetado ----------

export type PontoFluxo = {
  chave: string;
  rotulo: string;
  detalhe: string;
  entradas: number;
  saidas: number;
  saldo: number;
};

/**
 * Projeção para os próximos N dias:
 * entradas = vendas previstas (média do mesmo dia da semana nas últimas 4 semanas)
 *          + contas a receber lançadas (atrasadas ficam de fora: conservador);
 * saídas   = contas a pagar lançadas (vencidas entram hoje, pois precisam ser pagas).
 */
export function projetarFluxo({
  hoje,
  dias = 30,
  mediaPorDiaSemana,
  vendidoHoje,
  lancamentos,
}: {
  hoje: string;
  dias?: number;
  mediaPorDiaSemana: number[];
  vendidoHoje: number;
  lancamentos: { tipo: TipoLancamento; valorCentavos: number; vencimento: Date }[];
}) {
  const entradasLanc = new Map<string, number>();
  const saidas = new Map<string, number>();
  for (const l of lancamentos) {
    const v = chaveCivil(l.vencimento);
    if (l.tipo === "PAGAR") {
      const dia = v < hoje ? hoje : v;
      saidas.set(dia, (saidas.get(dia) ?? 0) + l.valorCentavos);
    } else if (v >= hoje) {
      entradasLanc.set(v, (entradasLanc.get(v) ?? 0) + l.valorCentavos);
    }
  }

  let saldo = 0;
  let totalEntradas = 0;
  let totalSaidas = 0;
  let vendasPrevistas = 0;
  let primeiroNegativo: string | null = null;
  let minimo = { valor: Infinity, chave: hoje };
  const pontos: PontoFluxo[] = [];
  for (let i = 0; i < dias; i++) {
    const chave = somarDiasChave(hoje, i);
    const diaSemana = new Date(`${chave}T12:00:00Z`).getUTCDay();
    const media = mediaPorDiaSemana[diaSemana] ?? 0;
    const vendas = i === 0 ? Math.max(0, media - vendidoHoje) : media;
    const entradas = Math.round(vendas + (entradasLanc.get(chave) ?? 0));
    const sai = saidas.get(chave) ?? 0;
    saldo += entradas - sai;
    totalEntradas += entradas;
    totalSaidas += sai;
    vendasPrevistas += vendas;
    if (saldo < 0 && !primeiroNegativo) primeiroNegativo = chave;
    if (saldo < minimo.valor) minimo = { valor: saldo, chave };
    pontos.push({
      chave,
      rotulo: i === 0 ? "Hoje" : chaveDiaMes(chave),
      detalhe: i === 0 ? `Hoje, ${chaveData(chave)}` : `${chaveSemana(chave)}, ${chaveData(chave)}`,
      entradas,
      saidas: sai,
      saldo,
    });
  }
  return {
    pontos,
    totalEntradas,
    totalSaidas,
    vendasPrevistas: Math.round(vendasPrevistas),
    saldoFinal: saldo,
    primeiroNegativo,
    /** Pior saldo do período (quando negativo, é o caixa que falta cobrir). */
    minimo: { valor: Number.isFinite(minimo.valor) ? minimo.valor : 0, chave: minimo.chave },
    diasNegativos: pontos.filter((p) => p.saldo < 0).length,
  };
}
