import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import type { Papel } from "@prisma/client";
import { db } from "./db";
import { lerSessao } from "./session";

const assinaturaDo = cache((restauranteId: string) => db.assinatura.findUnique({ where: { restauranteId } }));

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

  // cache(): layout e página da mesma requisição consultam a assinatura uma vez só.
  const assinatura = await assinaturaDo(sessao.restauranteId);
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
