import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";

export default function NaoEncontrado() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-4 text-center">
      <Logo />
      <p className="mt-10 text-6xl font-semibold tracking-tight text-primary">404</p>
      <h1 className="mt-3 text-xl font-semibold">Página não encontrada</h1>
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">O endereço pode estar errado ou a página mudou de lugar.</p>
      <div className="mt-6 flex gap-2">
        <Button asChild>
          <Link href="/app">Ir para o painel</Link>
        </Button>
        <Button asChild variante="secondary">
          <Link href="/">Página inicial</Link>
        </Button>
      </div>
    </main>
  );
}
