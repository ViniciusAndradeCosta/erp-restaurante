import "server-only";
import { createHash } from "node:crypto";
import { db } from "@/lib/db";

/** O link de redefinição ainda pode ser usado? (só lê; a troca valida de novo). */
export async function tokenValido(token: string) {
  if (!token || token.length < 20) return false;
  const registro = await db.tokenSenha.findUnique({
    where: { tokenHash: createHash("sha256").update(token).digest("hex") },
    select: { usadoEm: true, expiraEm: true, usuario: { select: { ativo: true } } },
  });
  return Boolean(registro && !registro.usadoEm && registro.expiraEm > new Date() && registro.usuario.ativo);
}
