import Link from "next/link";
import { sair } from "@/app/actions/auth";
import { db } from "@/lib/db";
import { exigirRestaurante } from "@/lib/tenant";

const menu = [
  { href: "/app", rotulo: "Painel" },
  { href: "/app/pedidos", rotulo: "Pedidos" },
  { href: "/app/caixa", rotulo: "Caixa" },
  { href: "/app/cardapio", rotulo: "Cardápio" },
];

export default async function LayoutApp({ children }: { children: React.ReactNode }) {
  const s = await exigirRestaurante();
  const restaurante = await db.restaurante.findUnique({
    where: { id: s.restauranteId },
    include: { assinatura: true },
  });
  const trial = restaurante?.assinatura?.status === "TRIAL" ? restaurante.assinatura.fimTrial : null;
  const diasTrial = trial ? Math.ceil((trial.getTime() - Date.now()) / 864e5) : null;

  return (
    <div className="min-h-screen md:flex">
      <aside className="border-b border-stone-200 bg-white md:w-56 md:border-r md:border-b-0">
        <div className="p-4">
          <p className="text-lg font-bold text-orange-600">Comanda ERP</p>
          <p className="truncate text-sm text-stone-500">{restaurante?.nome}</p>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-2 pb-2 md:flex-col">
          {menu.map((m) => (
            <Link key={m.href} href={m.href} className="rounded-lg px-3 py-2 text-sm hover:bg-orange-50">
              {m.rotulo}
            </Link>
          ))}
        </nav>
        <form action={sair} className="hidden p-4 md:block">
          <p className="mb-2 text-xs text-stone-500">{s.nome}</p>
          <button className="text-sm text-stone-600 underline">Sair</button>
        </form>
      </aside>
      <main className="flex-1 p-4 md:p-8">
        {diasTrial !== null && (
          <div className="mb-6 rounded-lg bg-orange-50 px-4 py-2 text-sm text-orange-800">
            Teste grátis: faltam {diasTrial} dia(s).
          </div>
        )}
        {children}
      </main>
    </div>
  );
}
