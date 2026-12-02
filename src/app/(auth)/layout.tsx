import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { ThemeToggle } from "@/components/ui/controles";
import { VitrinePainel } from "@/modules/auth/components/vitrine-painel";

/** Split-screen: formulário à esquerda, vitrine de valor à direita. */
export default function LayoutAuth({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)]">
      <div className="flex flex-col px-5 py-6 sm:px-10 lg:px-14">
        <header className="flex items-center justify-between">
          <Link href="/" className="rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring/50">
            <Logo />
          </Link>
          <ThemeToggle />
        </header>
        <main className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-10 animate-enter">{children}</main>
        <footer className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>© {new Date().getFullYear()} Comanda ERP</span>
          <span className="flex gap-4">
            <Link href="/#planos" className="hover:text-foreground">
              Planos
            </Link>
            <a href="mailto:suporte@comanda.app" className="hover:text-foreground">
              Suporte
            </a>
          </span>
        </footer>
      </div>
      <VitrinePainel className="sticky top-0 hidden h-dvh lg:flex" />
    </div>
  );
}
