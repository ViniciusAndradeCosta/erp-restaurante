/** Regras de validação compartilhadas entre o formulário (tempo real) e o servidor. */

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const SENHA_MIN = 8;

export function validarEmail(email: string): string | undefined {
  if (!email.trim()) return "Informe seu e-mail";
  if (!EMAIL_RE.test(email.trim())) return "Informe um e-mail válido (ex.: voce@restaurante.com)";
}

export function validarNovaSenha(senha: string): string | undefined {
  if (!senha) return "Crie uma senha";
  if (senha.length < SENHA_MIN) return `Use pelo menos ${SENHA_MIN} caracteres`;
}

const NIVEIS = [
  { rotulo: "Muito fraca", tom: "danger" },
  { rotulo: "Fraca", tom: "danger" },
  { rotulo: "Razoável", tom: "warning" },
  { rotulo: "Boa", tom: "success" },
  { rotulo: "Forte", tom: "success" },
] as const;

/** Força da senha de 0 a 4 (tamanho, números, maiúsculas/minúsculas e símbolos). */
export function forcaSenha(senha: string) {
  let pontos = 0;
  if (senha.length >= SENHA_MIN) pontos++;
  if (senha.length >= 12) pontos++;
  if (/\d/.test(senha) && /[a-zA-Z]/.test(senha)) pontos++;
  if (/[a-z]/.test(senha) && /[A-Z]/.test(senha)) pontos++;
  if (/[^a-zA-Z0-9]/.test(senha)) pontos++;
  const nivel = Math.min(4, senha.length < SENHA_MIN ? Math.min(pontos, 1) : pontos) as 0 | 1 | 2 | 3 | 4;
  return { nivel, ...NIVEIS[nivel] };
}
