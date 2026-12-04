import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { OPERA_CAIXA, pode } from "@/lib/papeis";
import { exigirRestaurante } from "@/lib/tenant";
import { Comanda } from "@/modules/vendas/components/comanda";
import { detalhePedido, produtosParaVenda } from "@/modules/vendas/queries";
import { origem } from "@/modules/vendas/regras";

export const metadata: Metadata = { title: "Pedido" };

export default async function Pedido({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { restauranteId, papel } = await exigirRestaurante();
  const [pedido, produtos, caixa, restaurante] = await Promise.all([
    detalhePedido(id, restauranteId),
    produtosParaVenda(restauranteId),
    db.caixa.findFirst({ where: { restauranteId, fechadoEm: null }, select: { id: true } }),
    db.restaurante.findUnique({ where: { id: restauranteId }, select: { taxaServico: true } }),
  ]);
  if (!pedido) notFound();

  return (
    <Comanda
      // eslint-disable-next-line react-hooks/purity -- Server Component: renderiza uma vez por requisição.
      agoraServidor={Date.now()}
      caixaAberto={Boolean(caixa)}
      podeReceber={pode(papel, OPERA_CAIXA)}
      taxaPadrao={restaurante?.taxaServico ?? 0}
      produtos={produtos}
      pedido={{
        id: pedido.id,
        numero: pedido.numero,
        tipo: pedido.tipo,
        status: pedido.status,
        origem: origem(pedido),
        mesa: pedido.mesa,
        pessoas: pedido.pessoas,
        taxaServico: pedido.taxaServico,
        contaPedidaEm: pedido.contaPedidaEm?.toISOString() ?? null,
        criadoEm: pedido.criadoEm.toISOString(),
        fechadoEm: pedido.fechadoEm?.toISOString() ?? null,
        atendente: pedido.usuario?.nome ?? null,
        cliente: pedido.cliente,
        entrega:
          pedido.tipo === "DELIVERY"
            ? {
                online: pedido.origem === "ONLINE",
                telefone: pedido.telefone ?? pedido.cliente?.telefone ?? null,
                endereco: pedido.endereco ?? pedido.cliente?.endereco ?? null,
                bairro: pedido.bairro,
                taxa: pedido.taxaEntrega,
                forma: pedido.formaPrevista,
                trocoPara: pedido.trocoPara,
                observacao: pedido.observacao,
              }
            : null,
        itens: pedido.itens.map((i) => ({
          id: i.id,
          produtoId: i.produto.id,
          nome: i.produto.nome,
          quantidade: i.quantidade,
          precoUnit: i.precoUnitCentavos,
          observacao: i.observacao,
        })),
        pagamentos: pedido.pagamentos.map((p) => ({
          id: p.id,
          forma: p.forma,
          valor: p.valorCentavos,
          criadoEm: p.criadoEm.toISOString(),
        })),
      }}
    />
  );
}
