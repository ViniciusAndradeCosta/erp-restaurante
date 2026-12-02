"use client";

import { useEffect } from "react";
import { RotateCcw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Erro({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-4 text-center">
      <span className="flex size-12 items-center justify-center rounded-xl bg-danger-soft text-danger">
        <TriangleAlert className="size-6" />
      </span>
      <h1 className="mt-5 text-xl font-semibold">Algo saiu do esperado</h1>
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">Tente novamente em instantes. Se persistir, fale com o suporte.</p>
      <Button className="mt-6" onClick={reset}>
        <RotateCcw /> Tentar novamente
      </Button>
    </main>
  );
}
