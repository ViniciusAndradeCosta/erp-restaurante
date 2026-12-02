import type { Metadata } from "next";
import { GESTAO, pode } from "@/lib/papeis";
import { exigirRestaurante } from "@/lib/tenant";
import { ListaCardapio } from "@/modules/cardapio/components/lista-cardapio";
import { dadosCardapio } from "@/modules/cardapio/queries";

export const metadata: Metadata = { title: "Cardápio" };

export default async function Cardapio({
  searchParams,
}: {
  searchParams: Promise<{ produto?: string; aba?: string; filtro?: string }>;
}) {
  const { restauranteId, papel } = await exigirRestaurante();
  const [dados, sp] = await Promise.all([dadosCardapio(restauranteId), searchParams]);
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
