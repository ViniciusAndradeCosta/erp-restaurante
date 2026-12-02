import { db } from "@/lib/db";
import { reais } from "@/lib/formato";
import { exigirRestaurante } from "@/lib/tenant";

export default async function Painel() {
  const { restauranteId } = await exigirRestaurante();
  const inicioDia = new Date();
  inicioDia.setHours(0, 0, 0, 0);

  const [pagamentos, pedidosHoje, abertos, maisVendidos] = await Promise.all([
    db.pagamento.aggregate({
      _sum: { valorCentavos: true },
      where: { pedido: { restauranteId }, criadoEm: { gte: inicioDia } },
    }),
    db.pedido.count({ where: { restauranteId, status: "PAGO", fechadoEm: { gte: inicioDia } } }),
    db.pedido.count({ where: { restauranteId, status: { in: ["ABERTO", "EM_PREPARO", "PRONTO", "ENTREGUE"] } } }),
    db.itemPedido.groupBy({
      by: ["produtoId"],
      _sum: { quantidade: true },
      where: { pedido: { restauranteId, status: "PAGO", fechadoEm: { gte: inicioDia } } },
      orderBy: { _sum: { quantidade: "desc" } },
      take: 5,
    }),
  ]);
  const faturamento = pagamentos._sum.valorCentavos ?? 0;
  const nomes = await db.produto.findMany({
    where: { id: { in: maisVendidos.map((m) => m.produtoId) }, restauranteId },
    select: { id: true, nome: true },
  });

  const indicadores = [
    { rotulo: "Faturamento hoje", valor: reais(faturamento) },
    { rotulo: "Pedidos pagos hoje", valor: String(pedidosHoje) },
    { rotulo: "Ticket médio", valor: reais(pedidosHoje ? Math.round(faturamento / pedidosHoje) : 0) },
    { rotulo: "Pedidos em aberto", valor: String(abertos) },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Painel do dia</h1>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {indicadores.map((i) => (
          <div key={i.rotulo} className="cartao">
            <p className="text-sm text-stone-500">{i.rotulo}</p>
            <p className="mt-1 text-2xl font-bold">{i.valor}</p>
          </div>
        ))}
      </div>
      <div className="cartao">
        <h2 className="mb-3 font-semibold">Mais vendidos hoje</h2>
        {maisVendidos.length === 0 ? (
          <p className="text-sm text-stone-500">Nenhuma venda fechada hoje ainda.</p>
        ) : (
          <ol className="space-y-1 text-sm">
            {maisVendidos.map((m) => (
              <li key={m.produtoId} className="flex justify-between">
                <span>{nomes.find((n) => n.id === m.produtoId)?.nome}</span>
                <span className="font-medium">{m._sum.quantidade}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
