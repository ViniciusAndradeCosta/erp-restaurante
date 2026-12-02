import Link from "next/link";
import { notFound } from "next/navigation";
import {
  adicionarItem,
  avancarStatus,
  cancelarPedido,
  receberPagamento,
  removerItem,
} from "@/app/actions/operacao";
import { db } from "@/lib/db";
import { reais } from "@/lib/formato";
import { FORMAS, origem, PROXIMO_STATUS, STATUS_PEDIDO } from "@/lib/rotulos";
import { exigirRestaurante } from "@/lib/tenant";

export default async function Pedido({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { restauranteId } = await exigirRestaurante();
  const pedido = await db.pedido.findFirst({
    where: { id, restauranteId },
    include: { mesa: true, itens: { include: { produto: true } }, pagamentos: true },
  });
  if (!pedido) notFound();

  const [produtos, caixa] = await Promise.all([
    db.produto.findMany({ where: { restauranteId, ativo: true }, orderBy: { nome: "asc" } }),
    db.caixa.findFirst({ where: { restauranteId, fechadoEm: null } }),
  ]);
  const total = pedido.itens.reduce((s, i) => s + i.quantidade * i.precoUnitCentavos, 0);
  const pago = pedido.pagamentos.reduce((s, p) => s + p.valorCentavos, 0);
  const editavel = pedido.status !== "PAGO" && pedido.status !== "CANCELADO";
  const st = STATUS_PEDIDO[pedido.status];

  return (
    <div className="max-w-3xl space-y-6">
      <Link href="/app/pedidos" className="text-sm text-stone-500 underline">← Pedidos</Link>
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-bold">Pedido #{pedido.numero} · {origem(pedido)}</h1>
        <span className={`rounded-full px-2 py-0.5 text-xs ${st.cor}`}>{st.rotulo}</span>
      </div>

      {editavel && (
        <form action={adicionarItem} className="cartao flex flex-wrap items-end gap-3">
          <input type="hidden" name="pedidoId" value={pedido.id} />
          <select name="produtoId" className="campo flex-1" required>
            {produtos.map((p) => (
              <option key={p.id} value={p.id}>{p.nome} · {reais(p.precoCentavos)}</option>
            ))}
          </select>
          <input name="quantidade" type="number" min={1} defaultValue={1} className="campo w-20" />
          <input name="observacao" placeholder="Obs. (sem cebola...)" className="campo flex-1" />
          <button className="botao" disabled={produtos.length === 0}>Adicionar</button>
        </form>
      )}

      <div className="cartao p-0">
        <table className="w-full text-sm">
          <tbody>
            {pedido.itens.map((i) => (
              <tr key={i.id} className="border-b border-stone-100">
                <td className="px-4 py-2">
                  {i.quantidade}x {i.produto.nome}
                  {i.observacao && <span className="block text-xs text-stone-500">{i.observacao}</span>}
                </td>
                <td className="px-4 py-2 text-right">{reais(i.quantidade * i.precoUnitCentavos)}</td>
                <td className="w-16 px-4 py-2 text-right">
                  {editavel && (
                    <form action={removerItem}>
                      <input type="hidden" name="itemId" value={i.id} />
                      <button className="text-xs text-red-600 underline">remover</button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
            <tr className="font-semibold">
              <td className="px-4 py-3">Total</td>
              <td className="px-4 py-3 text-right">{reais(total)}</td>
              <td />
            </tr>
          </tbody>
        </table>
      </div>

      {editavel && (
        <div className="flex flex-wrap gap-3">
          {PROXIMO_STATUS[pedido.status] && pedido.itens.length > 0 && (
            <form action={avancarStatus}>
              <input type="hidden" name="pedidoId" value={pedido.id} />
              <button className="botao-sec">{PROXIMO_STATUS[pedido.status]}</button>
            </form>
          )}
          {pago === 0 && (
            <form action={cancelarPedido}>
              <input type="hidden" name="pedidoId" value={pedido.id} />
              <button className="botao-sec text-red-600">Cancelar pedido</button>
            </form>
          )}
        </div>
      )}

      <div className="cartao space-y-3">
        <h2 className="font-semibold">Pagamento</h2>
        {pedido.pagamentos.map((p) => (
          <p key={p.id} className="text-sm">
            {FORMAS.find((f) => f[0] === p.forma)?.[1]}: {reais(p.valorCentavos)}
          </p>
        ))}
        {editavel && total > 0 && (
          caixa ? (
            <form action={receberPagamento} className="flex flex-wrap items-end gap-3">
              <input type="hidden" name="pedidoId" value={pedido.id} />
              <select name="forma" className="campo w-40">
                {FORMAS.map(([v, r]) => <option key={v} value={v}>{r}</option>)}
              </select>
              <input name="valor" placeholder={`Restante ${reais(total - pago)}`} className="campo w-44" inputMode="decimal" />
              <button className="botao">Receber</button>
            </form>
          ) : (
            <p className="text-sm text-stone-600">
              Abra o <Link href="/app/caixa" className="underline">caixa</Link> para receber pagamentos.
            </p>
          )
        )}
        {pedido.status === "PAGO" && <p className="text-sm text-emerald-700">Pedido pago e fechado.</p>}
      </div>
    </div>
  );
}
