"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { ErroNegocio, executar } from "@/lib/acao";
import { db } from "@/lib/db";
import { reais } from "@/lib/formato";
import { sucesso, type Resultado } from "@/lib/resultado";
import { totalItens } from "@/modules/vendas/regras";
import { proximoNumero } from "@/modules/vendas/servicos";
import { restaurantePublico } from "./queries";
import { pedidoOnlineSchema, type ConfirmacaoPedido, type PedidoOnline } from "./regras";

/** Pedidos de um mesmo telefone em 10 minutos (acima disso, parece abuso). */
const LIMITE_POR_TELEFONE = 4;

/**
 * Pedido feito pelo cliente no cardápio digital (rota pública, sem login).
 * Preços, disponibilidade e taxa de entrega vêm do banco, nunca do navegador.
 * O pedido entra no quadro como DELIVERY, etapa "Aberto", origem ONLINE.
 */
export async function enviarPedidoOnline(entrada: PedidoOnline): Promise<Resultado<ConfirmacaoPedido>> {
  return executar(async () => {
    const parsed = pedidoOnlineSchema.safeParse(entrada);
    if (!parsed.success) {
      const campos: Record<string, string> = {};
      for (const i of parsed.error.issues) campos[String(i.path[0])] ??= i.message;
      throw new ErroNegocio(Object.values(campos)[0] ?? "Confira os dados do pedido", campos);
    }
    const d = parsed.data;
    const r = await restaurantePublico(d.slug);
    if (!r) throw new ErroNegocio("Este cardápio não está disponível");
    if (!r.deliveryAtivo) throw new ErroNegocio("O restaurante não está recebendo pedidos agora");

    // Mesmo carrinho enviado de novo (clique duplo, rede instável): devolve o pedido já criado.
    const existente = await db.pedido.findUnique({ where: { chaveOnline: d.chave }, include: { itens: true } });
    if (existente) {
      if (existente.restauranteId !== r.id) throw new ErroNegocio("Pedido inválido");
      return sucesso("Pedido recebido", confirmacao(existente, r.tempoPreparo, 0));
    }

    const recentes = await db.pedido.count({
      where: { restauranteId: r.id, origem: "ONLINE", telefone: d.telefone, criadoEm: { gte: new Date(Date.now() - 10 * 6e4) } },
    });
    if (recentes >= LIMITE_POR_TELEFONE) {
      throw new ErroNegocio("Recebemos vários pedidos deste telefone agora há pouco. Fale com o restaurante para confirmar.");
    }

    const [bairro, produtos] = await Promise.all([
      db.bairroEntrega.findFirst({ where: { id: d.bairroId, restauranteId: r.id, ativo: true } }),
      db.produto.findMany({
        where: { id: { in: d.itens.map((i) => i.produtoId) }, restauranteId: r.id },
        select: { id: true, nome: true, precoCentavos: true, ativo: true, esgotado: true },
      }),
    ]);
    if (!bairro) throw new ErroNegocio("Ainda não entregamos neste bairro", { bairroId: "Escolha um bairro da lista" });

    const porId = new Map(produtos.map((p) => [p.id, p]));
    const itens = d.itens.map((i) => {
      const p = porId.get(i.produtoId);
      if (!p || !p.ativo) throw new ErroNegocio("Um item do carrinho saiu do cardápio. Remova-o e tente de novo.");
      if (p.esgotado) throw new ErroNegocio(`${p.nome} acabou de esgotar. Remova-o do carrinho para continuar.`);
      return { produtoId: p.id, quantidade: i.quantidade, precoUnitCentavos: p.precoCentavos, observacao: i.observacao || null };
    });
    const subtotal = totalItens(itens);
    if (subtotal < r.pedidoMinimo) throw new ErroNegocio(`O pedido mínimo é ${reais(r.pedidoMinimo)} (sem a entrega)`);
    const total = subtotal + bairro.taxaCentavos;
    if (d.forma === "DINHEIRO" && d.trocoPara && d.trocoPara < total) {
      throw new ErroNegocio(`O troco precisa ser para um valor acima de ${reais(total)}`, { trocoPara: "Valor abaixo do total" });
    }

    const endereco = [d.endereco, d.complemento].filter(Boolean).join(" · ");
    // O cliente fica no cadastro (pelo telefone) para os próximos pedidos e para o histórico.
    const cliente =
      (await db.cliente.findFirst({ where: { restauranteId: r.id, telefone: d.telefone }, select: { id: true } })) ??
      (await db.cliente.create({
        data: { restauranteId: r.id, nome: d.nome, telefone: d.telefone, endereco: `${endereco} · ${bairro.nome}` },
        select: { id: true },
      }));

    // Dois pedidos ao mesmo tempo podem disputar o mesmo número: tenta de novo.
    for (let tentativa = 0; ; tentativa++) {
      try {
        const pedido = await db.$transaction(async (tx) =>
          tx.pedido.create({
            data: {
              restauranteId: r.id,
              numero: await proximoNumero(tx, r.id),
              tipo: "DELIVERY",
              origem: "ONLINE",
              chaveOnline: d.chave,
              clienteId: cliente.id,
              clienteNome: d.nome,
              telefone: d.telefone,
              endereco,
              bairro: bairro.nome,
              taxaEntrega: bairro.taxaCentavos,
              formaPrevista: d.forma,
              trocoPara: d.forma === "DINHEIRO" ? (d.trocoPara ?? null) : null,
              observacao: d.observacao || null,
              itens: { create: itens },
            },
            include: { itens: true },
          }),
        );
        revalidatePath("/app", "layout");
        return sucesso("Pedido recebido", confirmacao(pedido, r.tempoPreparo, bairro.tempoMin));
      } catch (e) {
        const unico = e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
        if (!unico || tentativa >= 3) throw e;
        // A chave já gravada por outro envio simultâneo: devolve o pedido dele.
        const ja = await db.pedido.findUnique({ where: { chaveOnline: d.chave }, include: { itens: true } });
        if (ja) return sucesso("Pedido recebido", confirmacao(ja, r.tempoPreparo, bairro.tempoMin));
      }
    }
  });
}

function confirmacao(
  p: {
    id: string;
    numero: number;
    taxaEntrega: number;
    formaPrevista: ConfirmacaoPedido["forma"] | null;
    trocoPara: number | null;
    itens: { quantidade: number; precoUnitCentavos: number }[];
  },
  preparo: number,
  entrega: number,
): ConfirmacaoPedido {
  return {
    id: p.id,
    numero: p.numero,
    total: totalItens(p.itens) + p.taxaEntrega,
    previsaoMin: preparo + entrega,
    forma: p.formaPrevista ?? "PIX",
    trocoPara: p.trocoPara,
  };
}
