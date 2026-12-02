/**
 * Datas sempre no fuso do restaurante, não do servidor.
 * Em produção o servidor costuma rodar em UTC: sem isso, "hoje" virava às 21h.
 */
export const FUSO = process.env.NEXT_PUBLIC_FUSO_HORARIO || "America/Sao_Paulo";

export const DIA_MS = 864e5;

const fmtChave = new Intl.DateTimeFormat("en-CA", {
  timeZone: FUSO,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const fmtPartes = new Intl.DateTimeFormat("en-US", {
  timeZone: FUSO,
  hourCycle: "h23",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
});

/** "2026-12-01" do instante no fuso local. */
export function chaveDia(data: Date = new Date()): string {
  return fmtChave.format(data);
}

/** Diferença (ms) entre a hora local do fuso e UTC naquele instante. */
function deslocamento(data: Date): number {
  const p = Object.fromEntries(fmtPartes.formatToParts(data).map((x) => [x.type, x.value]));
  const comoUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  return comoUtc - Math.floor(data.getTime() / 1000) * 1000;
}

/** Instante em que começa o dia (meia-noite local) de uma chave "AAAA-MM-DD". */
export function inicioDaChave(chave: string): Date {
  const [a, m, d] = chave.split("-").map(Number);
  const meiaNoiteUtc = Date.UTC(a, m - 1, d);
  return new Date(meiaNoiteUtc - deslocamento(new Date(meiaNoiteUtc)));
}

export function inicioDoDia(data: Date = new Date()): Date {
  return inicioDaChave(chaveDia(data));
}

export function inicioDoMes(data: Date = new Date()): Date {
  return inicioDaChave(chaveDia(data).slice(0, 8) + "01");
}

/** Soma dias de calendário a uma chave "AAAA-MM-DD". */
export function somarDiasChave(chave: string, dias: number): string {
  const [a, m, d] = chave.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
}

/** Soma meses a uma chave, ajustando o dia (31/01 + 1 mês = 28/02 ou 29/02). */
export function somarMesesChave(chave: string, meses: number): string {
  const [a, m, d] = chave.split("-").map(Number);
  const alvo = new Date(Date.UTC(a, m - 1 + meses, 1));
  const ultimoDia = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate();
  alvo.setUTCDate(Math.min(d, ultimoDia));
  return alvo.toISOString().slice(0, 10);
}

/** Dia da semana (0 = domingo) de uma chave. */
export function diaDaSemana(chave: string): number {
  const [a, m, d] = chave.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d)).getUTCDay();
}

/** Converte chave em Date para colunas @db.Date (data civil, meia-noite UTC). */
export function dataCivil(chave: string): Date {
  return new Date(`${chave}T00:00:00.000Z`);
}

/** Chave de uma coluna @db.Date vinda do banco. */
export function chaveCivil(data: Date): string {
  return data.toISOString().slice(0, 10);
}

/** Diferença em dias de calendário entre duas chaves (b - a). */
export function diasEntre(a: string, b: string): number {
  return Math.round((dataCivil(b).getTime() - dataCivil(a).getTime()) / DIA_MS);
}

export function hojeChave(): string {
  return chaveDia(new Date());
}
