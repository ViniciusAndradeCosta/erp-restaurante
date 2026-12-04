import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { lerSessao } from "@/lib/session";
import { FLUXO } from "@/modules/vendas/regras";

export const dynamic = "force-dynamic";

/**
 * "Pulso" do quadro de pedidos, consultado a cada poucos segundos pelo painel.
 * Devolve só uma assinatura (versao) do que está em andamento: se ela mudar, a tela
 * recarrega os dados do servidor. Com ?desde=<ms>, lista os pedidos online que
 * chegaram depois disso (para o alerta sonoro).
 */
export async function GET(req: Request) {
  const sessao = await lerSessao();
  if (!sessao?.restauranteId) return NextResponse.json({ erro: "Não autorizado" }, { status: 401 });
  const restauranteId = sessao.restauranteId;
  const agora = Date.now();
  const desde = Number(new URL(req.url).searchParams.get("desde"));
  const inicioDia = new Date(agora - 18 * 36e5);

  const [pedidos, itens, pagamentos, novos] = await Promise.all([
    db.pedido.aggregate({
      where: { restauranteId, OR: [{ status: { in: FLUXO } }, { atualizadoEm: { gte: inicioDia } }] },
      _count: true,
      _max: { atualizadoEm: true },
    }),
    db.itemPedido.aggregate({
      where: { pedido: { restauranteId, status: { in: FLUXO } } },
      _count: true,
      _sum: { quantidade: true },
    }),
    db.pagamento.count({ where: { pedido: { restauranteId, status: { in: FLUXO } } } }),
    desde > 0
      ? db.pedido.findMany({
          where: { restauranteId, origem: "ONLINE", criadoEm: { gt: new Date(desde) } },
          select: { id: true, numero: true, clienteNome: true, bairro: true },
          orderBy: { criadoEm: "asc" },
          take: 10,
        })
      : Promise.resolve([]),
  ]);

  const versao = [
    pedidos._count,
    pedidos._max.atualizadoEm?.getTime() ?? 0,
    itens._count,
    itens._sum.quantidade ?? 0,
    pagamentos,
  ].join(".");

  return NextResponse.json(
    { versao, agora, novos: novos.map((p) => ({ id: p.id, numero: p.numero, cliente: p.clienteNome, bairro: p.bairro })) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
