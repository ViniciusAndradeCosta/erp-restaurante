"use client";

import { ArrowRight, LoaderCircle, Sparkles } from "lucide-react";
import { useAcao } from "@/hooks/use-acao";
import { cn } from "@/lib/utils";
import { entrarModoDemo } from "../actions";

/** Entrada sem fricção: um clique cria um restaurante de exemplo e abre o painel. */
export function BotaoDemo({ className, variante = "destaque" }: { className?: string; variante?: "destaque" | "simples" }) {
  const { executar, pendente } = useAcao(entrarModoDemo);
  return (
    <button
      type="button"
      onClick={() => executar(new FormData())}
      disabled={pendente}
      aria-busy={pendente || undefined}
      className={cn(
        "group relative flex w-full items-center gap-3 overflow-hidden rounded-xl border text-left transition-all outline-none",
        "focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-wait",
        variante === "destaque"
          ? "border-primary/25 bg-primary-soft/60 px-4 py-3 hover:border-primary/45 hover:bg-primary-soft hover:shadow-md"
          : "border-border bg-card px-3.5 py-2.5 shadow-xs hover:bg-accent",
        className,
      )}
    >
      <span
        className={cn(
          "flex shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm",
          variante === "destaque" ? "size-9" : "size-7",
        )}
      >
        {pendente ? <LoaderCircle className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-foreground">
          {pendente ? "Preparando sua demonstração…" : "Entrar em modo demonstração"}
        </span>
        <span className="block text-xs text-muted-foreground">
          {pendente ? "Gerando 60 dias de vendas, estoque e financeiro" : "1 clique · sem cadastro · dados de exemplo"}
        </span>
      </span>
      {!pendente && (
        <ArrowRight className="size-4 shrink-0 text-primary transition-transform group-hover:translate-x-0.5" />
      )}
    </button>
  );
}
