import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { dataHora, formatarCnpj, reais } from "@/lib/formato";
import { exigirRestaurante } from "@/lib/tenant";
import { AcoesImpressao } from "@/modules/vendas/components/impressao";
import { detalhePedido } from "@/modules/vendas/queries";
import { ROTULO_FORMA, origem, totalItens, totalPago, valorTaxa } from "@/modules/vendas/regras";

export const metadata: Metadata = { title: "Conta" };

/** Conta para conferência do cliente, no formato de bobina térmica de 80 mm. */
export default async function ImpressaoConta({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { restauranteId } = await exigirRestaurante();
  const [pedido, restaurante] = await Promise.all([
    detalhePedido(id, restauranteId),
    db.restaurante.findUnique({ where: { id: restauranteId }, select: { nome: true, cnpj: true, telefone: true } }),
  ]);
  if (!pedido || !restaurante) notFound();

  const subtotal = totalItens(pedido.itens);
  const taxa = valorTaxa(subtotal, pedido.taxaServico);
  const total = subtotal + taxa + pedido.taxaEntrega;
  const pago = totalPago(pedido.pagamentos);
  const restante = Math.max(0, total - pago);
  const pessoas = pedido.pessoas && pedido.pessoas >= 2 ? pedido.pessoas : null;
  const quitado = pedido.status === "PAGO";

  return (
    <main className="min-h-dvh bg-white text-black print:min-h-0">
      <style>{"@page { size: 80mm auto; margin: 3mm; } @media print { html, body { background: #fff !important; } }"}</style>
      <AcoesImpressao />
      <article className="mx-auto w-[72mm] py-6 font-mono text-[12px] leading-snug print:py-0">
        <header className="text-center">
          <p className="text-[14px] font-bold uppercase">{restaurante.nome}</p>
          {restaurante.cnpj && <p>CNPJ {formatarCnpj(restaurante.cnpj)}</p>}
          {restaurante.telefone && <p>{restaurante.telefone}</p>}
        </header>
        <Divisor />
        <p className="text-center font-bold">{quitado ? "COMPROVANTE DE CONSUMO" : "CONFERÊNCIA DE CONTA"}</p>
        <p className="mt-1 flex justify-between gap-2">
          <span>{origem(pedido)}</span>
          <span>Comanda #{pedido.numero}</span>
        </p>
        <p className="flex justify-between gap-2">
          <span>{dataHora(new Date())}</span>
          {pessoas && <span>{pessoas} pessoas</span>}
        </p>
        {pedido.usuario?.nome && <p>Atendimento: {pedido.usuario.nome}</p>}
        <Divisor />
        <table className="w-full border-collapse">
          <tbody>
            {pedido.itens.map((i) => (
              <tr key={i.id} className="align-top">
                <td className="pr-1.5 whitespace-nowrap">{i.quantidade}x</td>
                <td className="w-full">
                  {i.produto.nome}
                  {i.observacao && <span className="block text-[11px]">obs: {i.observacao}</span>}
                </td>
                <td className="pl-1.5 text-right whitespace-nowrap">{reais(i.quantidade * i.precoUnitCentavos)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <Divisor />
        <Linha rotulo="Subtotal" valor={reais(subtotal)} />
        {pedido.taxaServico > 0 && <Linha rotulo={`Serviço ${pedido.taxaServico}% (opcional)`} valor={reais(taxa)} />}
        {pedido.taxaEntrega > 0 && <Linha rotulo="Taxa de entrega" valor={reais(pedido.taxaEntrega)} />}
        <Linha rotulo="TOTAL" valor={reais(total)} forte />
        {pago > 0 && (
          <>
            <Divisor />
            {pedido.pagamentos.map((p) => (
              <Linha key={p.id} rotulo={`Pago em ${ROTULO_FORMA[p.forma]}`} valor={reais(p.valorCentavos)} />
            ))}
            {!quitado && <Linha rotulo="FALTA PAGAR" valor={reais(restante)} forte />}
          </>
        )}
        {pessoas && !quitado && restante > 0 && (
          <Linha rotulo={`Dividido por ${pessoas}`} valor={`${reais(Math.ceil(restante / pessoas))} cada`} />
        )}
        <Divisor />
        <p className="text-center text-[11px]">NÃO É DOCUMENTO FISCAL</p>
        <p className="mt-1 text-center text-[11px]">Obrigado pela preferência!</p>
      </article>
    </main>
  );
}

function Divisor() {
  return <hr className="my-2 border-0 border-t border-dashed border-black" />;
}

function Linha({ rotulo, valor, forte }: { rotulo: string; valor: string; forte?: boolean }) {
  return (
    <p className={`flex justify-between gap-2 ${forte ? "text-[14px] font-bold" : ""}`}>
      <span>{rotulo}</span>
      <span className="whitespace-nowrap">{valor}</span>
    </p>
  );
}
