import Link from "next/link";
import { db } from "@/lib/db";
import { reais } from "@/lib/formato";

export const dynamic = "force-dynamic";

export default async function Inicio() {
  const planos = await db.plano.findMany({ where: { ativo: true }, orderBy: { precoCentavos: "asc" } });
  return (
    <main className="mx-auto max-w-5xl px-4 py-12">
      <header className="flex items-center justify-between">
        <span className="text-xl font-bold text-orange-600">Comanda ERP</span>
        <Link href="/entrar" className="botao-sec">Entrar</Link>
      </header>

      <section className="py-16 text-center">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
          Seu restaurante organizado, do pedido ao caixa.
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-stone-600">
          Comandas, cardápio, controle de caixa, estoque com ficha técnica e relatórios em um só lugar.
          Teste grátis por 14 dias, sem cartão.
        </p>
        <Link href="/cadastro" className="botao mt-8 px-6 py-3 text-base">Começar teste grátis</Link>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {planos.map((p) => (
          <div key={p.id} className="cartao">
            <h2 className="font-semibold">{p.nome}</h2>
            <p className="mt-2 text-3xl font-bold">
              {reais(p.precoCentavos)}<span className="text-sm font-normal text-stone-500">/mês</span>
            </p>
            <p className="mt-2 text-sm text-stone-600">Até {p.limiteUsuarios} usuários</p>
          </div>
        ))}
      </section>
    </main>
  );
}
