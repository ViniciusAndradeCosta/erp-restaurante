import type { Metadata } from "next";
import { GESTAO } from "@/lib/papeis";
import { exigirRestaurante } from "@/lib/tenant";
import { AbasConfiguracoes } from "@/modules/configuracoes/components/abas-configuracoes";
import { dadosConfiguracoes } from "@/modules/configuracoes/queries";
import { dadosDelivery } from "@/modules/delivery/queries";
import { dadosNotificacoes } from "@/modules/notificacoes/queries";

export const metadata: Metadata = { title: "Configurações" };

const ABAS = ["restaurante", "delivery", "equipe", "notificacoes", "assinatura", "aparencia"] as const;

export default async function Configuracoes({ searchParams }: { searchParams: Promise<{ aba?: string }> }) {
  const s = await exigirRestaurante(GESTAO);
  const [dados, notificacoes, delivery, { aba }] = await Promise.all([
    dadosConfiguracoes(s.restauranteId),
    dadosNotificacoes(s.restauranteId, s.usuarioId),
    dadosDelivery(s.restauranteId),
    searchParams,
  ]);
  const abaInicial = (ABAS as readonly string[]).includes(aba ?? "") ? (aba as (typeof ABAS)[number]) : "restaurante";
  // eslint-disable-next-line react-hooks/purity -- Server Component: renderiza uma vez por requisição.
  return <AbasConfiguracoes dados={dados} notificacoes={notificacoes} delivery={delivery} abaInicial={abaInicial} usuarioId={s.usuarioId} agora={Date.now()} />;
}
