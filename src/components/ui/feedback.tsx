import { cn } from "@/lib/utils";
import { tomSolido, type Tom } from "./estilos";

export function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("animate-pulse rounded-md bg-muted", className)} {...props} />;
}

export function Kbd({ className, ...props }: React.ComponentProps<"kbd">) {
  return (
    <kbd
      className={cn(
        "inline-flex h-5 min-w-5 items-center justify-center gap-0.5 rounded border bg-muted px-1 font-sans text-[11px] font-medium text-muted-foreground",
        className,
      )}
      {...props}
    />
  );
}

export function Progresso({
  valor,
  max = 100,
  tom = "primary",
  className,
  rotulo,
}: {
  valor: number;
  max?: number;
  tom?: Tom;
  className?: string;
  rotulo?: string;
}) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (valor / max) * 100)) : 0;
  return (
    <div
      role="progressbar"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={rotulo}
      className={cn("h-1.5 w-full overflow-hidden rounded-full bg-muted", className)}
    >
      <div className={cn("h-full rounded-full transition-[width] duration-500 ease-out", tomSolido[tom])} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Separador({ className }: { className?: string }) {
  return <div role="separator" className={cn("h-px w-full bg-border", className)} />;
}

/** Estado vazio ilustrativo, sempre com um próximo passo claro. */
export function EmptyState({
  icone,
  titulo,
  descricao,
  children,
  className,
  compacto,
}: {
  icone: React.ReactNode;
  titulo: string;
  descricao?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
  compacto?: boolean;
}) {
  return (
    <div className={cn("flex flex-col items-center px-6 text-center", compacto ? "py-8" : "py-14", className)}>
      <div className={cn("relative mb-5", compacto ? "size-14" : "size-20")} aria-hidden>
        <div
          className="absolute -inset-8 opacity-60 [mask-image:radial-gradient(closest-side,black,transparent)]"
          style={{
            backgroundImage: "radial-gradient(circle, var(--border) 1px, transparent 1px)",
            backgroundSize: "10px 10px",
          }}
        />
        <div className="absolute inset-0 rotate-6 rounded-2xl bg-primary-soft" />
        <div className="absolute inset-0 -rotate-3 rounded-2xl border bg-card shadow-card" />
        <div
          className={cn(
            "absolute inset-0 flex items-center justify-center text-primary",
            compacto ? "[&_svg]:size-6" : "[&_svg]:size-8",
          )}
        >
          {icone}
        </div>
      </div>
      <h3 className={cn("font-semibold tracking-tight", compacto ? "text-sm" : "text-base")}>{titulo}</h3>
      {descricao && <p className="mt-1 max-w-sm text-[13px] text-muted-foreground">{descricao}</p>}
      {children && <div className="mt-5 flex flex-wrap items-center justify-center gap-2">{children}</div>}
    </div>
  );
}

export function Avatar({ nome, className }: { nome: string; className?: string }) {
  const partes = nome.trim().split(/\s+/);
  const ini = ((partes[0]?.[0] ?? "") + (partes.length > 1 ? partes[partes.length - 1][0] : "")).toUpperCase();
  return (
    <span
      className={cn(
        "inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-semibold text-primary-soft-foreground select-none",
        className,
      )}
      aria-hidden
    >
      {ini || "?"}
    </span>
  );
}
