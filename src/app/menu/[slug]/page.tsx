import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CardapioDigital } from "@/modules/delivery/components/cardapio-digital";
import { cardapioPublico, restaurantePublico } from "@/modules/delivery/queries";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const r = await restaurantePublico((await params).slug);
  return r
    ? { title: { absolute: `${r.nome} · Cardápio e delivery` }, description: `Peça online no ${r.nome}: cardápio completo e entrega.` }
    : { title: "Cardápio não encontrado" };
}

/** Cardápio digital público do restaurante, com pedido de delivery. */
export default async function Menu({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const dados = await cardapioPublico(slug);
  if (!dados) notFound();
  return <CardapioDigital slug={slug} dados={dados} />;
}
