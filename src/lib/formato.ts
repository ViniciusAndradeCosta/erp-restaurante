const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export const reais = (centavos: number) => brl.format(centavos / 100);

/** "12,50" | "12.50" | "1.234,56" -> 1250 | 123456 */
export function paraCentavos(texto: string): number {
  const limpo = texto.trim().replace(/[R$\s]/g, "");
  const normal = limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo;
  const valor = Math.round(Number(normal) * 100);
  if (!Number.isFinite(valor) || valor < 0) throw new Error("Valor inválido");
  return valor;
}
