"use client";

import { CircleAlert, CircleCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { forcaSenha } from "../regras";

/** Ícone de estado do campo para validação em tempo real. */
export function IconeValidacao({ valido, invalido }: { valido?: boolean; invalido?: boolean }) {
  if (invalido) return <CircleAlert className="mr-2 size-4 text-danger" aria-hidden />;
  if (valido) return <CircleCheck className="mr-2 size-4 text-success" aria-hidden />;
  return null;
}

export function MedidorSenha({ senha }: { senha: string }) {
  if (!senha) return null;
  const { nivel, rotulo, tom } = forcaSenha(senha);
  const cor = tom === "danger" ? "bg-danger" : tom === "warning" ? "bg-warning" : "bg-success";
  return (
    <div className="flex items-center gap-3" aria-live="polite">
      <div className="grid flex-1 grid-cols-4 gap-1">
        {[1, 2, 3, 4].map((i) => (
          <span
            key={i}
            className={cn("h-1 rounded-full transition-colors duration-300", i <= Math.max(nivel, 1) ? cor : "bg-muted")}
          />
        ))}
      </div>
      <span className="w-20 text-right text-xs text-muted-foreground">{rotulo}</span>
    </div>
  );
}

export function AlertaErro({ children }: { children: React.ReactNode }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-lg border border-danger/20 bg-danger-soft px-3 py-2.5 text-[13px] text-danger-soft-foreground animate-enter"
    >
      <CircleAlert className="mt-px size-4 shrink-0" />
      <span>{children}</span>
    </div>
  );
}

export function Divisor({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 text-xs text-muted-foreground">
      <span className="h-px flex-1 bg-border" />
      {children}
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}
