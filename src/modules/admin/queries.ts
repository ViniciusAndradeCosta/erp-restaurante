import "server-only";
import { db } from "@/lib/db";

export async function dadosAdmin() {
  const restaurantes = await db.restaurante.findMany({
    include: {
      assinatura: { include: { plano: { select: { nome: true, precoCentavos: true } } } },
      _count: { select: { usuarios: true, pedidos: true } },
    },
    orderBy: { criadoEm: "desc" },
  });
  const reais = restaurantes.filter((r) => !r.demo);
  const status = (s: string) => reais.filter((r) => r.assinatura?.status === s);
  return {
    mrr: status("ATIVA").reduce((s, r) => s + (r.assinatura?.plano.precoCentavos ?? 0), 0),
    ativos: status("ATIVA").length,
    trial: status("TRIAL").length,
    inadimplentes: status("INADIMPLENTE").length,
    demos: restaurantes.length - reais.length,
    restaurantes: restaurantes.map((r) => ({
      id: r.id,
      nome: r.nome,
      demo: r.demo,
      plano: r.assinatura?.plano.nome ?? "—",
      preco: r.assinatura?.plano.precoCentavos ?? 0,
      status: r.assinatura?.status ?? "CANCELADA",
      fimTrial: r.assinatura?.fimTrial?.toISOString() ?? null,
      usuarios: r._count.usuarios,
      pedidos: r._count.pedidos,
      criadoEm: r.criadoEm.toISOString(),
    })),
  };
}

export type DadosAdmin = Awaited<ReturnType<typeof dadosAdmin>>;
