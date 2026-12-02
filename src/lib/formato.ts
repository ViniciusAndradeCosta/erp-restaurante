import { FUSO, chaveDia, diasEntre } from "./datas";

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const inteiro = new Intl.NumberFormat("pt-BR");
const umaCasa = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 1 });
const pct = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 1 });

export const reais = (centavos: number) => brl.format(centavos / 100);

/**
 * "R$ 12,3 mil" / "R$ 1,2 mi". Montado à mão: o `notation: "compact"` do Intl
 * varia entre versões de ICU (Node × navegador) e quebrava a hidratação.
 */
export function reaisCompacto(centavos: number): string {
  const valor = centavos / 100;
  const abs = Math.abs(valor);
  const sinal = valor < 0 ? "-" : "";
  if (abs >= 1e6) return `${sinal}R$ ${umaCasa.format(abs / 1e6)} mi`;
  if (abs >= 1e3) return `${sinal}R$ ${umaCasa.format(abs / 1e3)} mil`;
  return `${sinal}R$ ${inteiro.format(Math.round(abs))}`;
}

/** Rótulo de eixo em reais: completo abaixo de R$ 10 mil, compacto acima (um estilo por eixo). */
export const eixoReais = (centavos: number, compacto: boolean) =>
  compacto ? reaisCompacto(centavos) : `${centavos < 0 ? "-" : ""}R$ ${inteiro.format(Math.round(Math.abs(centavos) / 100))}`;

export const numero = (n: number, casas = 0) =>
  casas === 0
    ? inteiro.format(n)
    : new Intl.NumberFormat("pt-BR", { maximumFractionDigits: casas }).format(n);

/** 0.125 -> "+12,5%" */
export const variacao = (fracao: number) => `${fracao > 0 ? "+" : ""}${pct.format(fracao)}`;
export const percentual = (fracao: number) => pct.format(fracao);

/** Variação relativa segura: null quando não há base de comparação (anterior = 0). */
export function calcularVariacao(atual: number, anterior: number): number | null {
  if (!anterior) return null;
  return (atual - anterior) / Math.abs(anterior);
}

/** "1 produto" / "3 produtos". */
export const plural = (n: number, um: string, varios: string) => `${inteiro.format(n)} ${n === 1 ? um : varios}`;

// ---------- Dinheiro digitado ----------

/** "12,50" | "12.50" | "1.234,56" | "R$ 9" -> 1250 | 123456 | 900. Lança erro se inválido. */
export function paraCentavos(texto: string): number {
  const valor = tentarCentavos(texto);
  if (valor === null) throw new Error("Valor inválido");
  return valor;
}

export function tentarCentavos(texto: string | null | undefined): number | null {
  if (texto === null || texto === undefined) return null;
  const limpo = String(texto).trim().replace(/[R$\s]/g, "");
  if (!limpo) return null;
  const normal = limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo;
  if (!/^\d+(\.\d+)?$/.test(normal)) return null;
  const valor = Math.round(Number(normal) * 100);
  return Number.isFinite(valor) && valor >= 0 ? valor : null;
}

/** "1,5" -> 1.5 (quantidades de estoque). */
export function tentarDecimal(texto: string | null | undefined): number | null {
  if (texto === null || texto === undefined) return null;
  const limpo = String(texto).trim().replace(/\s/g, "");
  if (!limpo) return null;
  const normal = limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo;
  if (!/^-?\d+(\.\d+)?$/.test(normal)) return null;
  const n = Number(normal);
  return Number.isFinite(n) ? n : null;
}

/** 12.5 -> "12,50" para preencher inputs de valor. */
export const centavosParaTexto = (centavos: number) =>
  (centavos / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// ---------- Datas (sempre no fuso do restaurante) ----------

const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, ...o });
const fHora = fmt({ hour: "2-digit", minute: "2-digit" });
const fDataCurta = fmt({ day: "2-digit", month: "2-digit" });
const fData = fmt({ day: "2-digit", month: "2-digit", year: "numeric" });
const fDataHora = fmt({ day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const fDiaMes = fmt({ day: "numeric", month: "short" });
const fExtenso = fmt({ weekday: "long", day: "numeric", month: "long" });
const fSemana = fmt({ weekday: "short" });
const fUtcCurta = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", day: "2-digit", month: "2-digit" });
const fUtcData = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", day: "2-digit", month: "2-digit", year: "numeric" });
const fUtcDiaMes = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", day: "numeric", month: "short" });
const fUtcSemana = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", weekday: "short" });

export const hora = (d: Date) => fHora.format(d);
export const dataCurta = (d: Date) => fDataCurta.format(d);
export const data = (d: Date) => fData.format(d);
export const dataHora = (d: Date) => fDataHora.format(d);
export const diaMes = (d: Date) => fDiaMes.format(d).replace(".", "");
export const dataExtenso = (d: Date) => fExtenso.format(d);
export const diaSemana = (d: Date) => fSemana.format(d).replace(".", "");

/** Formatação de chaves "AAAA-MM-DD" (datas civis, sem fuso). */
export const chaveCurta = (chave: string) => fUtcCurta.format(new Date(`${chave}T00:00:00Z`));
export const chaveData = (chave: string) => fUtcData.format(new Date(`${chave}T00:00:00Z`));
export const chaveDiaMes = (chave: string) => fUtcDiaMes.format(new Date(`${chave}T00:00:00Z`)).replace(".", "");
export const chaveSemana = (chave: string) => fUtcSemana.format(new Date(`${chave}T00:00:00Z`)).replace(".", "");

/** "agora", "há 5 min", "há 2 h", "há 3 dias". */
export function tempoDecorrido(desde: Date, agora: Date = new Date()): string {
  const min = Math.floor((agora.getTime() - desde.getTime()) / 60000);
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.floor(h / 24);
  return d === 1 ? "ontem" : `há ${d} dias`;
}

/** Vencimento relativo de uma data civil: "hoje", "amanhã", "em 3 dias", "vencido há 2 dias". */
export function vencimentoRelativo(chave: string, hoje: string = chaveDia()): string {
  const d = diasEntre(hoje, chave);
  if (d === 0) return "hoje";
  if (d === 1) return "amanhã";
  if (d === -1) return "ontem";
  if (d > 1) return `em ${d} dias`;
  return `há ${-d} dias`;
}

export function saudacao(agora: Date = new Date()): string {
  const h = Number(fmt({ hour: "numeric", hourCycle: "h23" }).format(agora));
  if (h < 5) return "Boa noite";
  if (h < 12) return "Bom dia";
  if (h < 18) return "Boa tarde";
  return "Boa noite";
}

// ---------- Documentos e contato ----------

export function formatarTelefone(texto: string): string {
  const d = texto.replace(/\D/g, "").slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : "";
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

export function formatarCnpj(texto: string): string {
  const d = texto.replace(/\D/g, "").slice(0, 14);
  return d
    .replace(/^(\d{2})(\d)/, "$1.$2")
    .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1/$2")
    .replace(/(\d{4})(\d)/, "$1-$2");
}

export function formatarDocumento(texto: string): string {
  const d = texto.replace(/\D/g, "");
  if (d.length > 11) return formatarCnpj(d);
  return d
    .slice(0, 11)
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d{1,2})$/, "$1-$2");
}

/** Valida dígitos verificadores do CNPJ. */
export function cnpjValido(texto: string): boolean {
  const d = texto.replace(/\D/g, "");
  if (d.length !== 14 || /^(\d)\1+$/.test(d)) return false;
  const calc = (base: string, pesos: number[]) => {
    const soma = base.split("").reduce((s, n, i) => s + Number(n) * pesos[i], 0);
    const r = soma % 11;
    return r < 2 ? 0 : 11 - r;
  };
  const p1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const p2 = [6, ...p1];
  const d1 = calc(d.slice(0, 12), p1);
  const d2 = calc(d.slice(0, 12) + d1, p2);
  return d.endsWith(`${d1}${d2}`);
}
