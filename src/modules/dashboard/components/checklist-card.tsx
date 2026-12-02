"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Check, ChevronDown, Rocket, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progresso } from "@/components/ui/feedback";
import { cn } from "@/lib/utils";
import type { PassoChecklist } from "../checklist";

const CHAVE = "comanda:checklist-oculto";
const assinar = (cb: () => void) => {
  window.addEventListener("storage", cb);
  return () => window.removeEventListener("storage", cb);
};

/** Guia de primeiros passos: discreto, recolhível e some quando tudo estiver feito. */
export function ChecklistCard({ passos }: { passos: PassoChecklist[] }) {
  const oculto = useSyncExternalStore(
    assinar,
    () => localStorage.getItem(CHAVE) === "1",
    () => false,
  );
  const [aberto, setAberto] = useState(false);
  const feitos = passos.filter((p) => p.feito).length;
  const proximo = passos.find((p) => !p.feito);
  if (!proximo || oculto) return null;

  const ocultar = () => {
    localStorage.setItem(CHAVE, "1");
    window.dispatchEvent(new StorageEvent("storage", { key: CHAVE }));
  };

  return (
    <section className="mb-6 overflow-hidden rounded-xl border bg-card shadow-card animate-enter" aria-label="Primeiros passos">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
          <Rocket className="size-[18px]" />
        </span>
        <div className="min-w-48 flex-1">
          <p className="text-sm font-semibold">
            Configure seu restaurante{" "}
            <span className="font-normal text-muted-foreground tabular-nums">
              · {feitos} de {passos.length}
            </span>
          </p>
          <Progresso valor={feitos} max={passos.length} className="mt-2 max-w-sm" rotulo="Progresso da configuração" />
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden text-[13px] text-muted-foreground md:inline">
            Próximo: <strong className="font-medium text-foreground">{proximo.titulo}</strong>
          </span>
          {proximo.href && (
            <Button asChild tamanho="sm">
              <Link href={proximo.href}>{proximo.cta}</Link>
            </Button>
          )}
          <Button
            tamanho="icon-sm"
            variante="ghost"
            onClick={() => setAberto((a) => !a)}
            aria-expanded={aberto}
            aria-label={aberto ? "Recolher passos" : "Ver todos os passos"}
          >
            <ChevronDown className={cn("transition-transform", aberto && "rotate-180")} />
          </Button>
          <Button tamanho="icon-sm" variante="ghost" onClick={ocultar} aria-label="Ocultar guia de primeiros passos">
            <X />
          </Button>
        </div>
      </div>
      {aberto && (
        <ol className="grid gap-px border-t bg-border sm:grid-cols-2 lg:grid-cols-4">
          {passos.map((p, i) => (
            <li key={p.id} className="flex gap-3 bg-card p-4">
              <span
                className={cn(
                  "flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                  p.feito ? "bg-success text-white" : "border-2 border-dashed border-input text-muted-foreground",
                )}
              >
                {p.feito ? <Check className="size-3.5" strokeWidth={3} /> : i + 1}
              </span>
              <div className="min-w-0">
                <p className={cn("text-[13px] font-medium", p.feito && "text-muted-foreground line-through decoration-muted-foreground/40")}>
                  {p.titulo}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">{p.descricao}</p>
                {!p.feito && p.href && (
                  <Link href={p.href} className="mt-1.5 inline-block text-xs font-medium text-primary hover:underline">
                    {p.cta} →
                  </Link>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
