import "server-only";
import { cache } from "react";
import { db } from "@/lib/db";
import { PLANO_DO_TESTE, type PlanoVitrine } from "./recursos";

/** Plano do teste grátis e da demonstração; se ele não estiver à venda, o plano ativo mais caro. */
export async function planoDoTeste() {
  return (
    (await db.plano.findFirst({ where: { id: PLANO_DO_TESTE, ativo: true } })) ??
    (await db.plano.findFirst({ where: { ativo: true }, orderBy: { precoCentavos: "desc" } }))
  );
}

/** Planos à venda, do mais barato ao mais caro. */
export const planosAtivos = cache(async (): Promise<PlanoVitrine[]> => {
  const planos = await db.plano.findMany({ where: { ativo: true }, orderBy: { precoCentavos: "asc" } });
  return planos.map((p) => ({
    id: p.id,
    nome: p.nome,
    descricao: p.descricao,
    preco: p.precoCentavos,
    limiteUsuarios: p.limiteUsuarios,
    recursos: p.recursos,
    destaque: p.destaque,
  }));
});
