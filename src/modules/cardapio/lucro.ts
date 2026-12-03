import type { Tom } from "@/components/ui/estilos";

/**
 * Lucro por prato (compartilhado entre servidor e cliente).
 * CMV = custo dos insumos ÷ preço de venda. A meta de CMV fica nas configurações do restaurante.
 */

/** Linha da ficha técnica com o custo do insumo em R$ por unidade de medida (null = custo não cadastrado). */
export type LinhaCusto = { quantidade: number; custo: number | null };

export type CustoPrato = {
  /** Custo dos insumos de 1 unidade do prato, em centavos. */
  centavos: number;
  /** false quando falta o custo de algum insumo da ficha (o custo real é maior). */
  completo: boolean;
};

/** Custo de 1 unidade do prato pela ficha técnica. null quando não dá para calcular (sem ficha ou sem nenhum custo). */
export function custoDoPrato(ficha: LinhaCusto[]): CustoPrato | null {
  const comCusto = ficha.filter((l) => l.custo !== null);
  if (!comCusto.length) return null;
  const reais = comCusto.reduce((s, l) => s + l.quantidade * (l.custo ?? 0), 0);
  return { centavos: Math.round(reais * 100), completo: comCusto.length === ficha.length };
}

/** CMV em fração (0,32 = 32%). */
export const cmv = (custoCentavos: number, precoCentavos: number) => (precoCentavos > 0 ? custoCentavos / precoCentavos : null);

export type SituacaoMargem = "boa" | "atencao" | "baixa";

export const SITUACAO_MARGEM: Record<SituacaoMargem, { rotulo: string; tom: Tom }> = {
  boa: { rotulo: "Dentro da meta", tom: "success" },
  atencao: { rotulo: "Pouco acima da meta", tom: "warning" },
  baixa: { rotulo: "Margem baixa", tom: "danger" },
};

/** Até a meta: boa. Até 5 pontos acima: atenção. Mais que isso: margem baixa. */
export function situacaoMargem(cmvFracao: number, metaPct: number): SituacaoMargem {
  const pct = cmvFracao * 100;
  if (pct <= metaPct + 0.05) return "boa";
  if (pct <= metaPct + 5) return "atencao";
  return "baixa";
}

/** O prato está com o CMV acima da meta (é o que entra no alerta de margem e ganha sugestão de preço). */
export const acimaDaMeta = (cmvFracao: number | null, metaPct: number) =>
  cmvFracao !== null && situacaoMargem(cmvFracao, metaPct) !== "boa";

/** Preço que traz o CMV de volta à meta, arredondado para cima no ",90" (ex.: 47,23 → 47,90). */
export function precoSugerido(custoCentavos: number, metaPct: number) {
  const alvo = Math.ceil((custoCentavos * 100) / Math.max(metaPct, 1));
  let preco = Math.floor(alvo / 100) * 100 + 90;
  if (preco < alvo) preco += 100;
  return preco;
}

/** "32%" sem casas decimais. */
export const pctCmv = (fracao: number) => `${Math.round(fracao * 100)}%`;
