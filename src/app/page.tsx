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
  BellRing,
  Coins,
} from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ui/controles";
import { BotaoDemo } from "@/modules/auth/components/botao-demo";
import { PreviewProduto } from "@/modules/auth/components/preview-produto";
import { PROVA_SOCIAL } from "@/modules/auth/vitrine";
import { CartoesPlanos } from "@/modules/planos/components/cartoes-planos";
import { planosAtivos } from "@/modules/planos/queries";
import { planoMinimo, type Recurso } from "@/modules/planos/recursos";

export const dynamic = "force-dynamic";

const RECURSOS: { icone: typeof Package; titulo: string; texto: string; recurso?: Recurso }[] = [
  {
    icone: ClipboardList,
    titulo: "Comandas por mesa",
    texto: "Mapa de mesas, transferir e juntar, taxa de serviço, divisão por pessoa e conta impressa. Balcão e delivery no mesmo quadro.",
  },
  { icone: Wallet, titulo: "Caixa sem diferença", texto: "Pagamento dividido, troco, sangria e fechamento com o valor esperado na gaveta." },
  {
    icone: Package,
    titulo: "Estoque pela ficha técnica",
    texto: "Cada venda baixa os insumos e o sistema avisa quantos dias de estoque restam.",
    recurso: "ficha_tecnica",
  },
  {
    icone: Landmark,
    titulo: "Financeiro e fluxo de caixa",
    texto: "Contas a pagar e a receber com projeção de saldo para os próximos 30 dias.",
    recurso: "financeiro",
  },
  {
    icone: Coins,
    titulo: "Lucro por prato",
    texto: "Custo, CMV e lucro de cada prato. Quando a margem cai, o sistema sugere o novo preço.",
    recurso: "lucro_prato",
  },
  {
    icone: BellRing,
    titulo: "Alertas no celular",
    texto: "Estoque acabando, pedido atrasado e contas do dia no celular, e o resumo do dia por e-mail ou WhatsApp.",
    recurso: "alertas_celular",
  },
  { icone: BookOpenText, titulo: "Cardápio vivo", texto: "Preços, categorias e disponibilidade atualizados na hora para toda a equipe." },
  { icone: UsersRound, titulo: "Clientes e equipe", texto: "Histórico de consumo por cliente e acesso por função: dono, caixa, garçom e cozinha." },
];

export default async function Inicio() {
  const planos = await planosAtivos();
  // Recurso que não está no plano mais barato ganha o selo "A partir do <plano>".
  const aPartirDe = (r?: Recurso) => {
    const p = r ? planoMinimo(planos, r) : null;
    return p && p.id !== planos[0]?.id ? p.nome : null;
  };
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
              {RECURSOS.map(({ icone: Icone, titulo, texto, recurso }) => {
                const plano = aPartirDe(recurso);
                return (
                  <div key={titulo} className="rounded-xl border bg-card p-6 shadow-card">
                    <div className="flex items-start justify-between gap-3">
                      <span className="flex size-10 items-center justify-center rounded-lg bg-primary-soft text-primary">
                        <Icone className="size-5" />
                      </span>
                      {plano && <Badge>A partir do {plano}</Badge>}
                    </div>
                    <h3 className="mt-4 font-semibold">{titulo}</h3>
                    <p className="mt-1.5 text-sm text-muted-foreground">{texto}</p>
                  </div>
                );
              })}
            </div>
            <p className="mt-10 flex items-center justify-center gap-2 text-sm text-muted-foreground">
              <Command className="size-4" /> Atalhos de teclado e busca global (Ctrl K) para operar sem tirar a mão do teclado.
            </p>
          </div>
        </section>

        <section id="planos" className="mx-auto max-w-6xl px-4 py-20">
          <h2 className="text-center text-3xl font-semibold tracking-tight">Um plano para cada fase do restaurante</h2>
          <p className="mx-auto mt-3 max-w-2xl text-center text-muted-foreground">
            Cada plano inclui tudo do anterior: comece organizando a operação e cresça até acompanhar o restaurante de longe.
          </p>
          <CartoesPlanos
            className="mx-auto mt-12 max-w-5xl"
            planos={planos}
            acao={(p) => (
              <Button asChild variante={p.destaque ? "primary" : "secondary"} className="w-full">
                <Link href="/cadastro">Começar teste grátis</Link>
              </Button>
            )}
          />
          <p className="mx-auto mt-8 max-w-2xl text-center text-[13px] text-muted-foreground">
            O teste grátis de 14 dias libera todos os recursos, sem cartão de crédito. No fim, você escolhe o plano.
          </p>
          <p className="mt-3 text-center text-xs text-muted-foreground">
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
