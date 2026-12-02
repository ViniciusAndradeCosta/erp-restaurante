/**
 * Contrato único de retorno das Server Actions: o cliente sempre sabe se deu
 * certo, que mensagem mostrar no toast e quais campos marcar como inválidos.
 */
export type Resultado<T = undefined> =
  | { ok: true; mensagem?: string; dados?: T }
  | { ok: false; erro: string; campos?: Record<string, string> };

export type Acao<T = undefined> = (form: FormData) => Promise<Resultado<T>>;

export const sucesso = <T = undefined>(mensagem?: string, dados?: T): Resultado<T> => ({
  ok: true,
  mensagem,
  dados,
});

export const falha = (erro: string, campos?: Record<string, string>): Resultado<never> => ({
  ok: false,
  erro,
  campos,
});
