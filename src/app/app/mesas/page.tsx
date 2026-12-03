import type { Metadata } from "next";
import { GESTAO, pode } from "@/lib/papeis";
import { exigirRestaurante } from "@/lib/tenant";
import { MapaMesas } from "@/modules/mesas/components/mapa-mesas";
import { mapaMesas } from "@/modules/mesas/queries";

export const metadata: Metadata = { title: "Mesas" };

export default async function Mesas() {
  const { restauranteId, papel } = await exigirRestaurante();
  const mesas = await mapaMesas(restauranteId);
  // eslint-disable-next-line react-hooks/purity -- Server Component: renderiza uma vez por requisição.
  return <MapaMesas mesas={mesas} agoraServidor={Date.now()} podeGerenciar={pode(papel, GESTAO)} />;
}
