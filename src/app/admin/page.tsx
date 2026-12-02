import { sair } from "@/app/actions/auth";
import { db } from "@/lib/db";
import { reais } from "@/lib/formato";
import { exigirSuperadmin } from "@/lib/tenant";

export const dynamic = "force-dynamic";

const COR: Record<string, string> = {
  TRIAL: "bg-sky-100 text-sky-800",
  ATIVA: "bg-emerald-100 text-emerald-800",
  INADIMPLENTE: "bg-red-100 text-red-700",
  CANCELADA: "bg-stone-200 text-stone-600",
};

export default async function Admin() {
  await exigirSuperadmin();
  const restaurantes = await db.restaurante.findMany({
    include: { assinatura: { include: { plano: true } }, _count: { select: { usuarios: true, pedidos: true } } },
    orderBy: { criadoEm: "desc" },
  });
  const mrr = restaurantes
    .filter((r) => r.assinatura?.status === "ATIVA")
    .reduce((s, r) => s + (r.assinatura?.plano.precoCentavos ?? 0), 0);
  const contar = (st: string) => restaurantes.filter((r) => r.assinatura?.status === st).length;

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Administração do SaaS</h1>
        <form action={sair}><button className="botao-sec">Sair</button></form>
      </div>
      <div className="grid gap-4 sm:grid-cols-4">
        {[
          ["Receita mensal (MRR)", reais(mrr)],
          ["Assinantes ativos", contar("ATIVA")],
          ["Em teste", contar("TRIAL")],
          ["Inadimplentes", contar("INADIMPLENTE")],
        ].map(([r, v]) => (
          <div key={r} className="cartao">
            <p className="text-sm text-stone-500">{r}</p>
            <p className="mt-1 text-2xl font-bold">{v}</p>
          </div>
        ))}
      </div>
      <div className="cartao overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead className="bg-stone-50 text-left text-stone-500">
            <tr>
              <th className="px-4 py-2">Restaurante</th>
              <th className="px-4 py-2">Plano</th>
              <th className="px-4 py-2">Situação</th>
              <th className="px-4 py-2 text-right">Usuários</th>
              <th className="px-4 py-2 text-right">Pedidos</th>
              <th className="px-4 py-2">Desde</th>
            </tr>
          </thead>
          <tbody>
            {restaurantes.map((r) => (
              <tr key={r.id} className="border-t border-stone-100">
                <td className="px-4 py-2">{r.nome}</td>
                <td className="px-4 py-2">{r.assinatura?.plano.nome}</td>
                <td className="px-4 py-2">
                  <span className={`rounded-full px-2 py-0.5 text-xs ${COR[r.assinatura?.status ?? "CANCELADA"]}`}>
                    {r.assinatura?.status}
                  </span>
                </td>
                <td className="px-4 py-2 text-right">{r._count.usuarios}</td>
                <td className="px-4 py-2 text-right">{r._count.pedidos}</td>
                <td className="px-4 py-2">{r.criadoEm.toLocaleDateString("pt-BR")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
