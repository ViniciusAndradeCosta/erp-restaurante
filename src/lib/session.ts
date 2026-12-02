import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import type { Papel } from "@prisma/client";

const COOKIE = "erp_sessao";
const DIAS_LEMBRAR = 30;
const HORAS_SEM_LEMBRAR = 12;

export type Sessao = {
  usuarioId: string;
  restauranteId: string | null;
  papel: Papel;
  nome: string;
};

function chave() {
  const segredo = process.env.AUTH_SECRET;
  if (!segredo) throw new Error("AUTH_SECRET não configurado");
  return new TextEncoder().encode(segredo);
}

/**
 * "Lembrar-me" ligado: cookie persistente por 30 dias.
 * Desligado: cookie de sessão do navegador (e token expira em 12h).
 */
export async function criarSessao(sessao: Sessao, { lembrar = true }: { lembrar?: boolean } = {}) {
  const expira = new Date(Date.now() + (lembrar ? DIAS_LEMBRAR * 864e5 : HORAS_SEM_LEMBRAR * 36e5));
  const token = await new SignJWT({ ...sessao })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(expira)
    .sign(chave());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    ...(lembrar ? { expires: expira } : {}),
  });
}

export async function lerSessao(): Promise<Sessao | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, chave());
    return payload as unknown as Sessao;
  } catch {
    return null;
  }
}

export async function encerrarSessao() {
  (await cookies()).delete(COOKIE);
}
