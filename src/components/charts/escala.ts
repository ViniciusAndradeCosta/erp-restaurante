/** Escala com ticks "redondos" (0, 2.000, 4.000...) cobrindo [min, max]. */
export function escalaBonita(maxBruto: number, minBruto = 0, alvo = 4) {
  let max = Math.max(maxBruto, 0);
  const min = Math.min(minBruto, 0);
  if (max === 0 && min === 0) max = 10_000; // gráfico vazio: R$ 100 de referência
  const bruto = (max - min) / alvo;
  const mag = 10 ** Math.floor(Math.log10(bruto));
  const norm = bruto / mag;
  const passo = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10) * mag;
  const inicio = Math.floor(min / passo) * passo;
  const fim = Math.ceil(max / passo) * passo;
  const ticks: number[] = [];
  for (let v = inicio; v <= fim + passo / 2; v += passo) ticks.push(Math.round(v));
  return { min: inicio, max: fim, ticks };
}

/** Quais índices do eixo X recebem rótulo (sem colisão), sempre incluindo o último. */
export function indicesRotulados(n: number, maximo = 6): Set<number> {
  const passo = Math.max(1, Math.ceil(n / maximo));
  const s = new Set<number>();
  for (let i = n - 1; i >= 0; i -= passo) s.add(i);
  return s;
}
