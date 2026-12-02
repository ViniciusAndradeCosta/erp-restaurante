import type { Metadata } from "next";
import { OPERA_CAIXA } from "@/lib/papeis";
import { exigirRestaurante } from "@/lib/tenant";
import { PainelCaixa } from "@/modules/financeiro/components/painel-caixa";
import { caixaAtual, historicoCaixas } from "@/modules/financeiro/queries";

export const metadata: Metadata = { title: "Caixa" };

export default async function Caixa() {
  const { restauranteId } = await exigirRestaurante(OPERA_CAIXA);
  const [caixa, historico] = await Promise.all([caixaAtual(restauranteId), historicoCaixas(restauranteId)]);
  // eslint-disable-next-line react-hooks/purity -- Server Component: renderiza uma vez por requisição.
  return <PainelCaixa caixa={caixa} historico={historico} agora={Date.now()} />;
}
