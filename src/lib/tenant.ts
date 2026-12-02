import "server-only";
import { redirect } from "next/navigation";
import { db } from "./db";
import { lerSessao } from "./session";
import type { Papel } from "@prisma/client";

/**
 * Garante usuário logado, vinculado a um restaurante com assinatura válida.
 * Use em toda página/ação do painel do restaurante: o restauranteId retornado
 * é o ÚNICO que pode ser usado nas consultas (isolamento entre clientes).
 */
export async function exigirRestaurante(papeis?: Papel[]) {
  const sessao = await lerSessao();
  if (!sessao) redirect("/entrar");
  if (!sessao.restauranteId) redirect("/admin");
  if (papeis && !papeis.includes(sessao.papel)) redirect("/app");

  const assinatura = await db.assinatura.findUnique({
    where: { restauranteId: sessao.restauranteId },
  });
  const agora = new Date();
  const liberado =
    assinatura &&
    (assinatura.status === "ATIVA" ||
      (assinatura.status === "TRIAL" && assinatura.fimTrial && assinatura.fimTrial > agora));
  if (!liberado) redirect("/assinatura-pendente");

  return { ...sessao, restauranteId: sessao.restauranteId };
}

export async function exigirSuperadmin() {
  const sessao = await lerSessao();
  if (!sessao) redirect("/entrar");
  if (sessao.papel !== "SUPERADMIN") redirect("/app");
  return sessao;
}
