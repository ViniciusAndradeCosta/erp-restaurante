import type { Metadata } from "next";
import { GESTAO, pode } from "@/lib/papeis";
import { exigirRestaurante } from "@/lib/tenant";
import { ListaCardapio } from "@/modules/cardapio/components/lista-cardapio";
import { dadosCardapio } from "@/modules/cardapio/queries";
import { temRecurso } from "@/modules/planos/recursos";

export const metadata: Metadata = { title: "Cardápio" };

export default async function Cardapio({
  searchParams,
}: {
  searchParams: Promise<{ produto?: string; aba?: string; filtro?: string }>;
}) {
  const { restauranteId, papel, plano } = await exigirRestaurante();
  const lucro = temRecurso(plano.recursos, "lucro_prato") && pode(papel, GESTAO);
  const [dados, sp] = await Promise.all([dadosCardapio(restauranteId, { lucro }), searchParams]);
  return (
    <ListaCardapio
      key={`${sp.produto ?? ""}-${sp.filtro ?? ""}`}
      dados={dados}
      podeEditar={pode(papel, GESTAO)}
      produtoInicial={sp.produto}
      abaInicial={sp.aba === "ficha" ? "ficha" : "dados"}
      filtroInicial={sp.filtro}
    />
  );
}
