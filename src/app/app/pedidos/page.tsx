import type { Metadata } from "next";
import { db } from "@/lib/db";
import { exigirRestaurante } from "@/lib/tenant";
import { QuadroPedidos } from "@/modules/vendas/components/quadro-pedidos";
import { pedidosEmAndamento, pedidosEncerradosHoje } from "@/modules/vendas/queries";

export const metadata: Metadata = { title: "Pedidos" };

export default async function Pedidos() {
  const { restauranteId } = await exigirRestaurante();
  const [emAndamento, encerrados, restaurante] = await Promise.all([
    pedidosEmAndamento(restauranteId),
    pedidosEncerradosHoje(restauranteId),
    db.restaurante.findUnique({ where: { id: restauranteId }, select: { slug: true, deliveryAtivo: true } }),
  ]);
  // Atalho de pausa só aparece para quem já configurou o cardápio digital.
  const online = restaurante?.slug ? { ativo: restaurante.deliveryAtivo, slug: restaurante.slug } : null;
  // eslint-disable-next-line react-hooks/purity -- Server Component: renderiza uma vez por requisição.
  return <QuadroPedidos emAndamento={emAndamento} encerrados={encerrados} online={online} agoraServidor={Date.now()} />;
}
