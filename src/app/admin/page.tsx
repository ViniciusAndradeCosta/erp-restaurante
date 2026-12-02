import type { Metadata } from "next";
import { CircleAlert, FlaskConical, Hourglass, LogOut, Store, TrendingUp } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ui/controles";
import { KpiCard, PageHeader } from "@/components/ui/kpi";
import { reais } from "@/lib/formato";
import { exigirSuperadmin } from "@/lib/tenant";
import { sair } from "@/modules/auth/actions";
import { TabelaAssinantes } from "@/modules/admin/components/tabela-assinantes";
import { dadosAdmin } from "@/modules/admin/queries";

export const metadata: Metadata = { title: "Administração" };

export default async function Admin() {
  await exigirSuperadmin();
  const d = await dadosAdmin();

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4">
          <Logo />
          <Badge tom="primary">Administração</Badge>
          <div className="ml-auto flex items-center gap-1.5">
            <ThemeToggle />
            <form action={sair}>
              <Button variante="ghost" tamanho="sm" type="submit">
                <LogOut /> Sair
              </Button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 animate-enter">
        <PageHeader titulo="Visão do SaaS" descricao="Receita recorrente e saúde da base de assinantes (demonstrações não entram nos números)." />
        <section className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5" aria-label="Indicadores do SaaS">
          <KpiCard rotulo="Receita mensal (MRR)" valor={reais(d.mrr)} icone={<TrendingUp />} className="lg:col-span-1" />
          <KpiCard rotulo="Assinantes ativos" valor={d.ativos} icone={<Store />} />
          <KpiCard rotulo="Em teste" valor={d.trial} icone={<Hourglass />} />
          <KpiCard rotulo="Inadimplentes" valor={d.inadimplentes} icone={<CircleAlert />} destaque={d.inadimplentes ? "danger" : undefined} />
          <KpiCard rotulo="Demonstrações ativas" valor={d.demos} icone={<FlaskConical />} rodape="Apagadas após 24h" />
        </section>
        <TabelaAssinantes restaurantes={d.restaurantes} />
      </main>
    </div>
  );
}
