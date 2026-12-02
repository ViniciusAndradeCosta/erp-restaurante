import type { Metadata } from "next";
import { LogOut, Mail, ShieldAlert } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { sair } from "@/modules/auth/actions";

export const metadata: Metadata = { title: "Acesso suspenso" };

export default function AssinaturaPendente() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-4 py-12">
      <Logo className="mb-8" />
      <Card className="w-full max-w-md p-8 text-center animate-enter">
        <span className="mx-auto flex size-12 items-center justify-center rounded-xl bg-warning-soft text-warning-soft-foreground">
          <ShieldAlert className="size-6" />
        </span>
        <h1 className="mt-5 text-xl font-semibold tracking-tight">Seu acesso está suspenso</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          O período de teste terminou ou há uma mensalidade em aberto. Regularize para voltar a usar o sistema.{" "}
          <strong className="font-medium text-foreground">Seus dados continuam guardados.</strong>
        </p>
        <div className="mt-6 grid gap-2">
          <Button asChild tamanho="lg">
            <a href="mailto:financeiro@comanda.app?subject=Regularizar%20assinatura">
              <Mail /> Falar com o financeiro
            </a>
          </Button>
          <form action={sair}>
            <Button type="submit" variante="ghost" className="w-full">
              <LogOut /> Sair da conta
            </Button>
          </form>
        </div>
      </Card>
    </main>
  );
}
