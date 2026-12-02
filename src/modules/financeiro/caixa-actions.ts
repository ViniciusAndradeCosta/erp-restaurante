"use server";

import { revalidatePath } from "next/cache";
import { ErroNegocio, executar } from "@/lib/acao";
import { db } from "@/lib/db";
import { reais, tentarCentavos } from "@/lib/formato";
import { OPERA_CAIXA } from "@/lib/papeis";
import { sucesso, type Resultado } from "@/lib/resultado";
import { exigirRestaurante } from "@/lib/tenant";

async function caixaAberto(restauranteId: string) {
  return db.caixa.findFirst({ where: { restauranteId, fechadoEm: null } });
}

function valorDe(form: FormData, campo = "valor", obrigatorio = true) {
  const texto = String(form.get(campo) ?? "").trim();
  if (!texto && !obrigatorio) return 0;
  const v = tentarCentavos(texto);
  if (v === null) throw new ErroNegocio("Informe um valor válido (ex.: 150,00)", { [campo]: "Valor inválido" });
  return v;
}

function atualizar() {
  revalidatePath("/app", "layout");
}

export async function abrirCaixa(form: FormData): Promise<Resultado> {
  return executar(async () => {
    const s = await exigirRestaurante(OPERA_CAIXA);
    if (await caixaAberto(s.restauranteId)) throw new ErroNegocio("Já existe um caixa aberto");
    const valor = valorDe(form, "valor", false);
    await db.caixa.create({
      data: { restauranteId: s.restauranteId, usuarioId: s.usuarioId, valorAberturaCentavos: valor },
    });
    atualizar();
    return sucesso(`Caixa aberto com ${reais(valor)} de troco`);
  });
}

export async function movimentarCaixa(form: FormData): Promise<Resultado> {
  return executar(async () => {
    const { restauranteId } = await exigirRestaurante(OPERA_CAIXA);
    const caixa = await caixaAberto(restauranteId);
    if (!caixa) throw new ErroNegocio("Abra o caixa antes de registrar movimentos");
    const tipo = form.get("tipo") === "SUPRIMENTO" ? "SUPRIMENTO" : "SANGRIA";
    const valor = valorDe(form);
    if (valor <= 0) throw new ErroNegocio("Informe um valor maior que zero", { valor: "Valor deve ser maior que zero" });
    await db.movimentoCaixa.create({
      data: { caixaId: caixa.id, tipo, valorCentavos: valor, motivo: String(form.get("motivo") ?? "").trim() || null },
    });
    atualizar();
    return sucesso(`${tipo === "SANGRIA" ? "Sangria" : "Suprimento"} de ${reais(valor)} registrado`);
  });
}

export async function fecharCaixa(form: FormData): Promise<Resultado> {
  return executar(async () => {
    const { restauranteId } = await exigirRestaurante(OPERA_CAIXA);
    const caixa = await caixaAberto(restauranteId);
    if (!caixa) throw new ErroNegocio("Não há caixa aberto");
    const valor = valorDe(form);
    await db.caixa.update({ where: { id: caixa.id }, data: { fechadoEm: new Date(), valorFechamentoCentavos: valor } });
    atualizar();
    return sucesso(`Caixa fechado com ${reais(valor)} contados na gaveta`);
  });
}
