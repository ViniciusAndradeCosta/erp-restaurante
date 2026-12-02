import Link from "next/link";
import {
  ArrowRight,
  BookOpenText,
  Check,
  ClipboardList,
  Command,
  Landmark,
  Package,
  Sparkles,
  UsersRound,
  Wallet,
} from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ui/controles";
import { db } from "@/lib/db";
import { reais } from "@/lib/formato";
import { BotaoDemo } from "@/modules/auth/components/botao-demo";
import { PreviewProduto } from "@/modules/auth/components/preview-produto";
import { PROVA_SOCIAL } from "@/modules/auth/vitrine";

export const dynamic = "force-dynamic";

const RECURSOS = [
  { icone: ClipboardList, titulo: "Pedidos e comandas", texto: "Mesa, balcão e delivery num quadro por etapa, com alerta de pedido atrasado." },
  { icone: Wallet, titulo: "Caixa sem diferença", texto: "Pagamento dividido, troco, sangria e fechamento com o valor esperado na gaveta." },
  { icone: Package, titulo: "Estoque pela ficha técnica", texto: "Cada venda baixa os insumos e o sistema avisa quantos dias de estoque restam." },
  { icone: Landmark, titulo: "Financeiro e fluxo de caixa", texto: "Contas a pagar e a receber com projeção de saldo para os próximos 30 dias." },
  { icone: BookOpenText, titulo: "Cardápio vivo", texto: "Preços, categorias e disponibilidade atualizados na hora para toda a equipe." },
  { icone: UsersRound, titulo: "Clientes e equipe", texto: "Histórico de consumo por cliente e acesso por função: dono, caixa, garçom e cozinha." },
];

export default async function Inicio() {
  const planos = await db.plano.findMany({ where: { ativo: true }, orderBy: { precoCentavos: "asc" } });
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-transparent bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4">
          <Link href="/" aria-label="Comanda ERP">
            <Logo />
          </Link>
          <nav className="hidden gap-5 text-sm text-muted-foreground md:flex">
            <a href="#recursos" className="hover:text-foreground">
              Recursos
            </a>
            <a href="#planos" className="hover:text-foreground">
              Planos
            </a>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle />
            <Button asChild variante="ghost" tamanho="sm">
              <Link href="/entrar">Entrar</Link>
            </Button>
            <Button asChild tamanho="sm">
              <Link href="/cadastro">Testar grátis</Link>
            </Button>
          </div>
        </div>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 pt-16 pb-20 lg:grid-cols-[1.05fr_1fr] lg:pt-24">
          <div className="animate-enter">
            <span className="inline-flex items-center gap-1.5 rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground shadow-xs">
              <Sparkles className="size-3.5 text-primary" /> ERP completo para restaurantes
            </span>
            <h1 className="mt-6 text-4xl leading-[1.1] font-semibold tracking-tight text-balance sm:text-5xl">
              Seu restaurante organizado, do pedido ao caixa.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-muted-foreground">
              Comandas, caixa, estoque com ficha técnica e financeiro em um só lugar, com alertas que avisam antes do problema
              acontecer.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button asChild tamanho="lg">
                <Link href="/cadastro">
                  Começar teste grátis <ArrowRight />
                </Link>
              </Button>
              <div className="sm:w-80">
                <BotaoDemo variante="simples" />
              </div>
            </div>
            <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-muted-foreground">
              {["14 dias grátis", "Sem cartão de crédito", "Pronto em 5 minutos"].map((t) => (
                <li key={t} className="flex items-center gap-1.5">
                  <Check className="size-3.5 text-success" /> {t}
                </li>
              ))}
            </ul>
          </div>
          <div className="relative rounded-3xl bg-zinc-950 p-6 shadow-2xl ring-1 ring-black/5 sm:p-8 dark:ring-white/10">
            <div
              className="absolute inset-0 rounded-3xl"
              style={{ background: "radial-gradient(ellipse 80% 60% at 80% 0%, oklch(0.45 0.21 277 / 0.5), transparent 65%)" }}
              aria-hidden
            />
            <PreviewProduto className="relative" />
          </div>
        </section>

        <section id="recursos" className="border-y bg-card/50 py-20">
          <div className="mx-auto max-w-6xl px-4">
            <h2 className="text-center text-3xl font-semibold tracking-tight">Tudo o que a operação precisa</h2>
            <p className="mx-auto mt-3 max-w-2xl text-center text-muted-foreground">
              Módulos integrados: uma venda atualiza caixa, estoque, financeiro e indicadores ao mesmo tempo.
            </p>
            <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {RECURSOS.map(({ icone: Icone, titulo, texto }) => (
                <div key={titulo} className="rounded-xl border bg-card p-6 shadow-card">
                  <span className="flex size-10 items-center justify-center rounded-lg bg-primary-soft text-primary">
                    <Icone className="size-5" />
                  </span>
                  <h3 className="mt-4 font-semibold">{titulo}</h3>
                  <p className="mt-1.5 text-sm text-muted-foreground">{texto}</p>
                </div>
              ))}
            </div>
            <p className="mt-10 flex items-center justify-center gap-2 text-sm text-muted-foreground">
              <Command className="size-4" /> Atalhos de teclado e busca global (Ctrl K) para operar sem tirar a mão do teclado.
            </p>
          </div>
        </section>

        <section id="planos" className="mx-auto max-w-6xl px-4 py-20">
          <h2 className="text-center text-3xl font-semibold tracking-tight">Planos simples, sem surpresa</h2>
          <p className="mt-3 text-center text-muted-foreground">Todos os módulos em todos os planos. Muda só o tamanho da equipe.</p>
          <div className="mx-auto mt-12 grid max-w-4xl gap-4 sm:grid-cols-3">
            {planos.map((p, i) => (
              <div
                key={p.id}
                className={`relative rounded-2xl border bg-card p-6 shadow-card ${i === 1 ? "ring-2 ring-primary" : ""}`}
              >
                {i === 1 && (
                  <span className="absolute -top-3 left-6 rounded-full bg-primary px-2.5 py-0.5 text-xs font-medium text-primary-foreground">
                    Mais escolhido
                  </span>
                )}
                <h3 className="font-semibold">{p.nome}</h3>
                <p className="mt-3 text-3xl font-semibold tracking-tight">
                  {reais(p.precoCentavos)}
                  <span className="text-sm font-normal text-muted-foreground">/mês</span>
                </p>
                <ul className="mt-5 grid gap-2 text-sm text-muted-foreground">
                  <li className="flex items-center gap-2">
                    <Check className="size-4 text-success" /> Até {p.limiteUsuarios} usuários
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="size-4 text-success" /> Todos os módulos
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="size-4 text-success" /> Suporte por e-mail
                  </li>
                </ul>
                <Button asChild variante={i === 1 ? "primary" : "secondary"} className="mt-6 w-full">
                  <Link href="/cadastro">Começar teste grátis</Link>
                </Button>
              </div>
            ))}
          </div>
          <p className="mt-8 text-center text-xs text-muted-foreground">
            {PROVA_SOCIAL.restaurantes} · avaliação {PROVA_SOCIAL.avaliacao}
          </p>
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-8 text-sm text-muted-foreground">
          <Logo />
          <span>© {new Date().getFullYear()} Comanda ERP. Feito para quem vive a correria do salão.</span>
        </div>
      </footer>
    </div>
  );
}
