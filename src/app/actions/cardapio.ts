"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { paraCentavos } from "@/lib/formato";
import { exigirRestaurante } from "@/lib/tenant";

const GESTAO = ["DONO", "GERENTE"] as const;

export async function criarCategoria(form: FormData) {
  const { restauranteId } = await exigirRestaurante([...GESTAO]);
  const nome = String(form.get("nome") ?? "").trim();
  if (!nome) return;
  await db.categoria.create({ data: { restauranteId, nome } });
  revalidatePath("/app/cardapio");
}

export async function criarProduto(form: FormData) {
  const { restauranteId } = await exigirRestaurante([...GESTAO]);
  const nome = String(form.get("nome") ?? "").trim();
  const categoriaId = String(form.get("categoriaId") ?? "") || null;
  if (!nome) return;
  if (categoriaId) {
    // garante que a categoria é deste restaurante
    await db.categoria.findFirstOrThrow({ where: { id: categoriaId, restauranteId } });
  }
  await db.produto.create({
    data: {
      restauranteId,
      nome,
      categoriaId,
      descricao: String(form.get("descricao") ?? "").trim() || null,
      precoCentavos: paraCentavos(String(form.get("preco") ?? "")),
    },
  });
  revalidatePath("/app/cardapio");
}

export async function alternarProduto(form: FormData) {
  const { restauranteId } = await exigirRestaurante([...GESTAO]);
  const id = String(form.get("id"));
  const p = await db.produto.findFirstOrThrow({ where: { id, restauranteId } });
  await db.produto.update({ where: { id: p.id }, data: { ativo: !p.ativo } });
  revalidatePath("/app/cardapio");
}
