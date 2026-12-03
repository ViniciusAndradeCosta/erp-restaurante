"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ErroNegocio, executar, validar } from "@/lib/acao";
import { chaveDia, dataCivil, somarMesesChave } from "@/lib/datas";
import { db } from "@/lib/db";
import { reais, tentarCentavos } from "@/lib/formato";
import { GESTAO } from "@/lib/papeis";
import { sucesso, type Resultado } from "@/lib/resultado";
import { exigirRecurso } from "@/modules/planos/acesso";

const opcional = z
  .string()
  .trim()
  .transform((v) => v || null)
  .nullable()
  .optional();

const lancamentoSchema = z.object({
  id: opcional,
  tipo: z.enum(["PAGAR", "RECEBER"], { message: "Escolha se é a pagar ou a receber" }),
  descricao: z.string().trim().min(2, "Descreva o lançamento"),
  categoria: opcional,
  contraparte: opcional,
  clienteId: opcional,
  valor: z
    .string()
    .transform((v) => tentarCentavos(v))
    .refine((v): v is number => v !== null && v > 0, "Informe um valor maior que zero"),
  vencimento: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Informe a data de vencimento"),
  observacao: opcional,
  pago: z.preprocess((v) => v === "on" || v === "true", z.boolean()),
  repetir: z.coerce.number().int().min(1).max(24).catch(1),
});

function atualizar() {
  revalidatePath("/app", "layout");
}

export async function salvarLancamento(form: FormData): Promise<Resultado<{ id: string }>> {
  return executar(async () => {
    const { restauranteId } = await exigirRecurso("financeiro", GESTAO);
    const d = validar(lancamentoSchema, form);
    if (d.clienteId) {
      const cliente = await db.cliente.findFirst({ where: { id: d.clienteId, restauranteId }, select: { nome: true } });
      if (!cliente) throw new ErroNegocio("Cliente não encontrado");
      d.contraparte ??= cliente.nome;
    }
    const dados = {
      tipo: d.tipo,
      descricao: d.descricao,
      categoria: d.categoria ?? null,
      contraparte: d.contraparte ?? null,
      clienteId: d.clienteId ?? null,
      valorCentavos: d.valor,
      observacao: d.observacao ?? null,
    };

    if (d.id) {
      const atual = await db.lancamento.findFirst({ where: { id: d.id, restauranteId } });
      if (!atual) throw new ErroNegocio("Lançamento não encontrado");
      await db.lancamento.update({
        where: { id: atual.id },
        data: {
          ...dados,
          vencimento: dataCivil(d.vencimento),
          pagoEm: d.pago ? (atual.pagoEm ?? new Date()) : null,
        },
      });
      atualizar();
      return sucesso("Lançamento atualizado", { id: atual.id });
    }

    const vezes = d.repetir;
    const criados = await db.$transaction(
      Array.from({ length: vezes }, (_, i) =>
        db.lancamento.create({
          data: {
            ...dados,
            restauranteId,
            descricao: vezes > 1 ? `${d.descricao} (${i + 1}/${vezes})` : d.descricao,
            vencimento: dataCivil(somarMesesChave(d.vencimento, i)),
            pagoEm: d.pago && i === 0 ? new Date() : null,
          },
        }),
      ),
    );
    atualizar();
    const rotulo = d.tipo === "PAGAR" ? "Conta a pagar" : "Conta a receber";
    return sucesso(
      vezes > 1 ? `${vezes} lançamentos mensais criados (${reais(d.valor)} cada)` : `${rotulo} de ${reais(d.valor)} criada`,
      { id: criados[0].id },
    );
  });
}

async function lancamentoDoRestaurante(form: FormData, restauranteId: string) {
  const id = String(form.get("id") ?? "");
  const l = await db.lancamento.findFirst({ where: { id, restauranteId } });
  if (!l) throw new ErroNegocio("Lançamento não encontrado");
  return l;
}

/** Baixa (pagamento ou recebimento) com a data de hoje. */
export async function baixarLancamento(form: FormData): Promise<Resultado> {
  return executar(async () => {
    const { restauranteId } = await exigirRecurso("financeiro", GESTAO);
    const l = await lancamentoDoRestaurante(form, restauranteId);
    if (!l.pagoEm) await db.lancamento.update({ where: { id: l.id }, data: { pagoEm: new Date() } });
    atualizar();
    return sucesso(`${l.tipo === "PAGAR" ? "Pagamento" : "Recebimento"} de ${reais(l.valorCentavos)} registrado`);
  });
}

export async function estornarLancamento(form: FormData): Promise<Resultado> {
  return executar(async () => {
    const { restauranteId } = await exigirRecurso("financeiro", GESTAO);
    const l = await lancamentoDoRestaurante(form, restauranteId);
    await db.lancamento.update({ where: { id: l.id }, data: { pagoEm: null } });
    atualizar();
    return sucesso("Baixa desfeita: o lançamento voltou para em aberto");
  });
}

export async function excluirLancamento(form: FormData): Promise<Resultado> {
  return executar(async () => {
    const { restauranteId } = await exigirRecurso("financeiro", GESTAO);
    const l = await lancamentoDoRestaurante(form, restauranteId);
    await db.lancamento.delete({ where: { id: l.id } });
    atualizar();
    return sucesso("Lançamento excluído");
  });
}

/** Opções do formulário de lançamento (carregadas sob demanda pelo cadastro rápido). */
export async function opcoesLancamento() {
  const { restauranteId } = await exigirRecurso("financeiro", GESTAO);
  const clientes = await db.cliente.findMany({
    where: { restauranteId },
    select: { id: true, nome: true },
    orderBy: { nome: "asc" },
    take: 500,
  });
  return { clientes, hoje: chaveDia() };
}
