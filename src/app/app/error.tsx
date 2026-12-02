"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RotateCcw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

/** Erro inesperado numa tela do app: mantém menu e header, oferece tentar de novo. */
export default function ErroApp({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <Card className="mx-auto mt-10 max-w-lg p-8 text-center animate-enter">
      <span className="mx-auto flex size-12 items-center justify-center rounded-xl bg-danger-soft text-danger">
        <TriangleAlert className="size-6" />
      </span>
      <h1 className="mt-5 text-lg font-semibold tracking-tight">Não foi possível carregar esta tela</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Pode ter sido uma instabilidade momentânea. Seus dados estão seguros: tente novamente em instantes.
      </p>
      {error.digest && <p className="mt-3 font-mono text-xs text-muted-foreground">Código: {error.digest}</p>}
      <div className="mt-6 flex justify-center gap-2">
        <Button onClick={reset}>
          <RotateCcw /> Tentar novamente
        </Button>
        <Button asChild variante="secondary">
          <Link href="/app">Ir para o painel</Link>
        </Button>
      </div>
    </Card>
  );
}
