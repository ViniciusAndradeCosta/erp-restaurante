"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ErroNegocio, executar, validar } from "@/lib/acao";
import { db } from "@/lib/db";
import { GESTAO } from "@/lib/papeis";
import { sucesso, type Resultado } from "@/lib/resultado";
import { exigirRestaurante } from "@/lib/tenant";
import { FLUXO } from "@/modules/vendas/regras";

const area = z
  .string()
  .trim()
  .max(30, "Use até 30 caracteres")
  .optional()
  .transform((v) => v || null);
const lugares = z.coerce.number().int("Use um número inteiro").min(1, "Mínimo de 1 lugar").max(30, "Máximo de 30 lugares");
const numero = z.coerce.number().int("Use um número inteiro").min(1, "Use números a partir de 1").max(9999, "Use até 9999");

const loteSchema = z
  .object({ de: numero, ate: numero, area, lugares })
  .refine((d) => d.ate >= d.de, { message: "O fim precisa ser maior ou igual ao início", path: ["ate"] })
  .refine((d) => d.ate - d.de < 100, { message: "Adicione até 100 mesas por vez", path: ["ate"] });

const mesaSchema = z.object({ id: z.string().min(1), numero, area, lugares });

const atualizar = () => revalidatePath("/app", "layout");

/** Adiciona mesas em sequência (ex.: 1 a 12 no Salão). Mesas removidas antes voltam ao mapa. */
export async function criarMesas(form: FormData): Promise<Resultado> {
  return executar(async () => {
    const { restauranteId } = await exigirRestaurante(GESTAO);
    const d = validar(loteSchema, form);
    const numeros = Array.from({ length: d.ate - d.de + 1 }, (_, i) => d.de + i);
    const existentes = await db.mesa.findMany({
      where: { restauranteId, numero: { in: numeros } },
      select: { numero: true, ativa: true },
    });
    const conhecidas = new Set(existentes.map((m) => m.numero));
    const novas = numeros.filter((n) => !conhecidas.has(n));
    const devolvidas = existentes.filter((m) => !m.ativa).map((m) => m.numero);
    if (!novas.length && !devolvidas.length) {
      throw new ErroNegocio(
        numeros.length === 1 ? `A mesa ${d.de} já está no mapa` : `As mesas de ${d.de} a ${d.ate} já estão no mapa`,
      );
    }
    await db.$transaction([
      db.mesa.createMany({ data: novas.map((n) => ({ restauranteId, numero: n, area: d.area, lugares: d.lugares })) }),
      db.mesa.updateMany({
        where: { restauranteId, numero: { in: devolvidas } },
        data: { ativa: true, area: d.area, lugares: d.lugares },
      }),
    ]);
    atualizar();
    const total = novas.length + devolvidas.length;
    const ignoradas = numeros.length - total;
    return sucesso(
      `${total === 1 ? "1 mesa adicionada" : `${total} mesas adicionadas`}${
        ignoradas ? ` (${ignoradas} já ${ignoradas === 1 ? "estava" : "estavam"} no mapa)` : ""
      }`,
    );
  });
}

export async function salvarMesa(form: FormData): Promise<Resultado> {
  return executar(async () => {
    const { restauranteId } = await exigirRestaurante(GESTAO);
    const d = validar(mesaSchema, form);
    const mesa = await db.mesa.findFirst({ where: { id: d.id, restauranteId } });
    if (!mesa) throw new ErroNegocio("Mesa não encontrada");
    if (d.numero !== mesa.numero) {
      const outra = await db.mesa.findUnique({
        where: { restauranteId_numero: { restauranteId, numero: d.numero } },
        include: { _count: { select: { pedidos: true } } },
      });
      if (outra?.ativa) throw new ErroNegocio(`Já existe a mesa ${d.numero}`, { numero: "Número já usado por outra mesa" });
      if (outra && outra._count.pedidos > 0) {
        throw new ErroNegocio(`O número ${d.numero} é de uma mesa removida que tem histórico de pedidos`, {
          numero: "Use “Adicionar mesas” para trazê-la de volta",
        });
      }
      if (outra) await db.mesa.delete({ where: { id: outra.id } });
    }
    await db.mesa.update({
      where: { id: mesa.id },
      data: { numero: d.numero, area: d.area, lugares: d.lugares, ativa: true },
    });
    atualizar();
    return sucesso(`Mesa ${d.numero} salva`);
  });
}

/** Tira a mesa do mapa. Com histórico de pedidos ela só é desativada (os relatórios continuam certos). */
export async function removerMesa(form: FormData): Promise<Resultado> {
  return executar(async () => {
    const { restauranteId } = await exigirRestaurante(GESTAO);
    const mesa = await db.mesa.findFirst({
      where: { id: String(form.get("id") ?? ""), restauranteId },
      include: { _count: { select: { pedidos: true } } },
    });
    if (!mesa) throw new ErroNegocio("Mesa não encontrada");
    const aberta = await db.pedido.findFirst({
      where: { mesaId: mesa.id, status: { in: FLUXO } },
      select: { numero: true },
    });
    if (aberta) {
      throw new ErroNegocio(`A mesa ${mesa.numero} está com a comanda #${aberta.numero} aberta. Feche ou transfira a comanda antes.`);
    }
    if (mesa._count.pedidos > 0) await db.mesa.update({ where: { id: mesa.id }, data: { ativa: false } });
    else await db.mesa.delete({ where: { id: mesa.id } });
    atualizar();
    return sucesso(`Mesa ${mesa.numero} removida do mapa`);
  });
}
