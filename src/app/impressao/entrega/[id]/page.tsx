import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { formatarTelefone, hora, reais } from "@/lib/formato";
import { exigirRestaurante } from "@/lib/tenant";
import { Bobina, Divisor, Linha } from "@/modules/vendas/components/bobina";
import { detalhePedido } from "@/modules/vendas/queries";
import { ROTULO_FORMA, totalItens, totalPago, valorTaxa } from "@/modules/vendas/regras";

export const metadata: Metadata = { title: "Via do entregador" };

/** Via do entregador: cliente, endereço, quanto cobrar e troco a levar. */
export default async function ViaEntrega({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { restauranteId } = await exigirRestaurante();
  const [pedido, restaurante] = await Promise.all([
    detalhePedido(id, restauranteId),
    db.restaurante.findUnique({ where: { id: restauranteId }, select: { nome: true, telefone: true } }),
  ]);
  if (!pedido || !restaurante) notFound();

  const subtotal = totalItens(pedido.itens);
  const servico = valorTaxa(subtotal, pedido.taxaServico);
  const total = subtotal + servico + pedido.taxaEntrega;
  const pago = totalPago(pedido.pagamentos);
  const cobrar = Math.max(0, total - pago);
  const telefone = pedido.telefone ?? pedido.cliente?.telefone ?? null;
  const endereco = pedido.endereco ?? pedido.cliente?.endereco ?? null;
  const troco = pedido.formaPrevista === "DINHEIRO" && pedido.trocoPara ? pedido.trocoPara - cobrar : 0;

  return (
    <Bobina>
      <p className="text-center text-[11px] font-bold tracking-widest uppercase">Entrega · {restaurante.nome}</p>
      <p className="text-center text-[30px] leading-none font-black">#{pedido.numero}</p>
      <p className="text-center text-[11px]">Pedido às {hora(pedido.criadoEm)}</p>
      <Divisor />
      <p className="text-[14px] font-bold">{pedido.clienteNome ?? pedido.cliente?.nome ?? "Cliente"}</p>
      {telefone && <p>Tel.: {formatarTelefone(telefone)}</p>}
      {endereco && <p className="mt-1 text-[13px] font-bold">{endereco}</p>}
      {pedido.bairro && <p className="text-[13px] font-bold uppercase">{pedido.bairro}</p>}
      {pedido.observacao && <p className="mt-1">Obs.: {pedido.observacao}</p>}
      <Divisor />
      {pedido.itens.map((i) => (
        <Linha key={i.id} rotulo={`${i.quantidade}x ${i.produto.nome}`} valor={reais(i.quantidade * i.precoUnitCentavos)} />
      ))}
      <Divisor />
      <Linha rotulo="Subtotal" valor={reais(subtotal)} />
      {servico > 0 && <Linha rotulo={`Serviço ${pedido.taxaServico}%`} valor={reais(servico)} />}
      {pedido.taxaEntrega > 0 && <Linha rotulo="Taxa de entrega" valor={reais(pedido.taxaEntrega)} />}
      <Linha rotulo="TOTAL" valor={reais(total)} forte />
      <Divisor />
      {cobrar === 0 ? (
        <p className="text-center text-[14px] font-bold">PAGO · NÃO COBRAR</p>
      ) : (
        <>
          <Linha rotulo="COBRAR NA ENTREGA" valor={reais(cobrar)} forte />
          {pedido.formaPrevista && <Linha rotulo="Forma" valor={ROTULO_FORMA[pedido.formaPrevista]} />}
          {troco > 0 && (
            <>
              <Linha rotulo="Troco para" valor={reais(pedido.trocoPara!)} />
              <Linha rotulo="LEVAR DE TROCO" valor={reais(troco)} forte />
            </>
          )}
        </>
      )}
      {restaurante.telefone && (
        <>
          <Divisor />
          <p className="text-center text-[11px]">Dúvidas: {restaurante.telefone}</p>
        </>
      )}
    </Bobina>
  );
}
