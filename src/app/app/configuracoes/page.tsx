import type { Metadata } from "next";
import { GESTAO } from "@/lib/papeis";
import { exigirRestaurante } from "@/lib/tenant";
import { AbasConfiguracoes } from "@/modules/configuracoes/components/abas-configuracoes";
import { dadosConfiguracoes } from "@/modules/configuracoes/queries";

export const metadata: Metadata = { title: "Configurações" };

const ABAS = ["restaurante", "equipe", "assinatura", "aparencia"] as const;

export default async function Configuracoes({ searchParams }: { searchParams: Promise<{ aba?: string }> }) {
  const s = await exigirRestaurante(GESTAO);
  const [dados, { aba }] = await Promise.all([dadosConfiguracoes(s.restauranteId), searchParams]);
  const abaInicial = (ABAS as readonly string[]).includes(aba ?? "") ? (aba as (typeof ABAS)[number]) : "restaurante";
  // eslint-disable-next-line react-hooks/purity -- Server Component: renderiza uma vez por requisição.
  return <AbasConfiguracoes dados={dados} abaInicial={abaInicial} usuarioId={s.usuarioId} agora={Date.now()} />;
}
