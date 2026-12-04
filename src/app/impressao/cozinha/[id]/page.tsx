import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hora } from "@/lib/formato";
import { exigirRestaurante } from "@/lib/tenant";
import { Bobina, Divisor } from "@/modules/vendas/components/bobina";
import { detalhePedido } from "@/modules/vendas/queries";
import { TIPO_PEDIDO, origem } from "@/modules/vendas/regras";

export const metadata: Metadata = { title: "Via da cozinha" };

/** Via da cozinha: número grande, itens e observações, sem preços. */
export default async function ViaCozinha({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { restauranteId } = await exigirRestaurante();
  const pedido = await detalhePedido(id, restauranteId);
  if (!pedido) notFound();

  return (
    <Bobina>
      <p className="text-center text-[11px] font-bold tracking-widest uppercase">Cozinha · {TIPO_PEDIDO[pedido.tipo]}</p>
      <p className="text-center text-[34px] leading-none font-black">#{pedido.numero}</p>
      <p className="mt-1 text-center font-bold">{origem(pedido)}</p>
      <p className="text-center text-[11px]">
        Pedido às {hora(pedido.criadoEm)} · impresso às {hora(new Date())}
      </p>
      <Divisor />
      <ul className="grid gap-1.5">
        {pedido.itens.map((i) => (
          <li key={i.id}>
            <p className="text-[15px] font-bold">
              {i.quantidade}x {i.produto.nome}
            </p>
            {i.observacao && <p className="ml-5 text-[13px] font-bold uppercase">» {i.observacao}</p>}
          </li>
        ))}
      </ul>
      {pedido.observacao && (
        <>
          <Divisor />
          <p className="font-bold">OBS. DO PEDIDO:</p>
          <p className="text-[13px]">{pedido.observacao}</p>
        </>
      )}
      <Divisor />
      <p className="text-center text-[11px]">{pedido.itens.reduce((s, i) => s + i.quantidade, 0)} itens</p>
    </Bobina>
  );
}
