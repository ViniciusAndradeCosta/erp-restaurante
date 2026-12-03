import type { Tom } from "@/components/ui/estilos";
import { numero } from "@/lib/formato";

export type NivelEstoque = "esgotado" | "critico" | "atencao" | "ok";

export const NIVEL_ESTOQUE: Record<NivelEstoque, { rotulo: string; tom: Tom; ordem: number }> = {
  esgotado: { rotulo: "Esgotado", tom: "danger", ordem: 0 },
  critico: { rotulo: "Abaixo do mínimo", tom: "danger", ordem: 1 },
  atencao: { rotulo: "Atenção", tom: "warning", ordem: 2 },
  ok: { rotulo: "Em dia", tom: "success", ordem: 3 },
};

/** Margem acima do mínimo em que já vale avisar (50%). */
const FAIXA_ATENCAO = 1.5;

export function nivelEstoque(quantidade: number, minimo: number): NivelEstoque {
  if (quantidade <= 0) return "esgotado";
  if (quantidade <= minimo) return "critico";
  if (quantidade <= minimo * FAIXA_ATENCAO) return "atencao";
  return "ok";
}

/** Quantos dias o estoque dura no ritmo atual de vendas (null = sem consumo recente). */
export function coberturaDias(quantidade: number, consumoDia: number): number | null {
  if (consumoDia <= 0) return null;
  return Math.max(0, quantidade / consumoDia);
}

export function textoCobertura(dias: number | null): string {
  if (dias === null) return "Sem consumo recente";
  if (dias < 1) return "Acaba hoje";
  if (dias < 1.5) return "~1 dia";
  return `~${Math.round(dias)} dias`;
}

/** Frase para alertas: "estoque para ~2 dias". */
export function fraseCobertura(dias: number | null): string {
  if (dias === null) return "abaixo do mínimo";
  if (dias < 1) return "estoque para menos de 1 dia";
  if (dias < 1.5) return "estoque para ~1 dia";
  return `estoque para ~${Math.round(dias)} dias`;
}

export const UNIDADES = ["kg", "g", "l", "ml", "un"] as const;

export const qtd = (n: number, unidade: string) => `${numero(n, unidade === "un" ? 0 : 3)} ${unidade}`;

const fCusto = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: 4 });

/** "R$ 38,90/kg" (até 4 casas para custos pequenos, como R$ 0,0389/g). */
export const custoPorUnidade = (custo: number, unidade: string) => `${fCusto.format(custo)}/${unidade}`;

/** Custo no formato do campo: "38,90" ou "0,0389". */
export const custoParaTexto = (custo: number) => custo.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 4 });

/** Valor do estoque em centavos (insumos com custo cadastrado). */
export const valorEmEstoque = (insumos: { quantidade: number; custo: number | null }[]) =>
  Math.round(insumos.reduce((s, i) => s + Math.max(0, i.quantidade) * (i.custo ?? 0), 0) * 100);
