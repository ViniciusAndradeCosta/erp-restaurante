import { cn } from "@/lib/utils";
import { tomSolido, tomSuave, type Tom } from "./estilos";

/** Badge de status semântico: a cor carrega significado, não decoração. */
export function Badge({
  tom = "neutral",
  ponto,
  className,
  children,
  ...props
}: React.ComponentProps<"span"> & { tom?: Tom; ponto?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 shrink-0 items-center gap-1.5 rounded-md px-1.5 text-xs font-medium whitespace-nowrap",
        "ring-1 ring-current/10 ring-inset",
        tomSuave[tom],
        className,
      )}
      {...props}
    >
      {ponto && <span className={cn("size-1.5 rounded-full", tomSolido[tom])} aria-hidden />}
      {children}
    </span>
  );
}

/** Pílula numérica para contadores (menu lateral, abas). */
export function Contador({ valor, tom = "neutral", className }: { valor: number; tom?: Tom; className?: string }) {
  if (!valor) return null;
  return (
    <span
      className={cn(
        "inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[11px] font-semibold tabular-nums",
        tom === "neutral" ? "bg-muted text-muted-foreground" : tomSuave[tom],
        className,
      )}
    >
      {valor > 99 ? "99+" : valor}
    </span>
  );
}
