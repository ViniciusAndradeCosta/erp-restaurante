import Link from "next/link";
import { abrirPedido, avancarStatus } from "@/app/actions/operacao";
import { db } from "@/lib/db";
import { reais } from "@/lib/formato";
import { origem, PROXIMO_STATUS, STATUS_PEDIDO } from "@/lib/rotulos";
import { exigirRestaurante } from "@/lib/tenant";

export const dynamic = "force-dynamic";

export default async function Pedidos() {
  const { restauranteId } = await exigirRestaurante();
  const pedidos = await db.pedido.findMany({
    where: { restauranteId, status: { notIn: ["PAGO", "CANCELADO"] } },
    include: { mesa: true, itens: { include: { produto: true } } },
    orderBy: { criadoEm: "asc" },
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Pedidos em andamento</h1>

      <form action={abrirPedido} className="cartao flex flex-wrap items-end gap-3">
        <label className="text-sm">
          <span className="mb-1 block font-medium">Tipo</span>
          <select name="tipo" className="campo">
            <option value="MESA">Mesa</option>
            <option value="BALCAO">Balcão</option>
            <option value="DELIVERY">Delivery</option>
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium">Nº mesa</span>
          <input name="mesa" type="number" min={1} className="campo w-24" />
        </label>
        <label className="flex-1 text-sm">
          <span className="mb-1 block font-medium">Cliente (opcional)</span>
          <input name="cliente" className="campo" />
        </label>
        <button className="botao">Abrir pedido</button>
      </form>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {pedidos.map((p) => {
          const total = p.itens.reduce((s, i) => s + i.quantidade * i.precoUnitCentavos, 0);
          const st = STATUS_PEDIDO[p.status];
          return (
            <div key={p.id} className="cartao flex flex-col gap-3">
              <div className="flex items-start justify-between">
                <Link href={`/app/pedidos/${p.id}`} className="font-semibold hover:underline">
                  #{p.numero} · {origem(p)}
                </Link>
                <span className={`rounded-full px-2 py-0.5 text-xs ${st.cor}`}>{st.rotulo}</span>
              </div>
              <ul className="flex-1 text-sm text-stone-600">
                {p.itens.map((i) => (
                  <li key={i.id}>{i.quantidade}x {i.produto.nome}{i.observacao ? ` (${i.observacao})` : ""}</li>
                ))}
                {p.itens.length === 0 && <li className="text-stone-400">Sem itens</li>}
              </ul>
              <div className="flex items-center justify-between">
                <span className="font-medium">{reais(total)}</span>
                {PROXIMO_STATUS[p.status] && p.itens.length > 0 && (
                  <form action={avancarStatus}>
                    <input type="hidden" name="pedidoId" value={p.id} />
                    <button className="botao-sec py-1 text-xs">{PROXIMO_STATUS[p.status]}</button>
                  </form>
                )}
              </div>
            </div>
          );
        })}
        {pedidos.length === 0 && <p className="text-stone-500">Nenhum pedido em andamento.</p>}
      </div>
    </div>
  );
}
