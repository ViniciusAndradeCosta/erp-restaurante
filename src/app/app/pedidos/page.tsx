import type { Metadata } from "next";
import { exigirRestaurante } from "@/lib/tenant";
import { QuadroPedidos } from "@/modules/vendas/components/quadro-pedidos";
import { pedidosEmAndamento, pedidosEncerradosHoje } from "@/modules/vendas/queries";

export const metadata: Metadata = { title: "Pedidos" };

export default async function Pedidos() {
  const { restauranteId } = await exigirRestaurante();
  const [emAndamento, encerrados] = await Promise.all([
    pedidosEmAndamento(restauranteId),
    pedidosEncerradosHoje(restauranteId),
  ]);
  // eslint-disable-next-line react-hooks/purity -- Server Component: renderiza uma vez por requisição.
  return <QuadroPedidos emAndamento={emAndamento} encerrados={encerrados} agoraServidor={Date.now()} />;
}
