import { cn } from "@/lib/utils";

/** Marca: uma comanda (ticket) dentro de um quadrado na cor primária. */
export function LogoMarca({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-7 shrink-0", className)} aria-hidden>
      <rect width="32" height="32" rx="8.5" fill="var(--primary)" />
      <path
        d="M10.5 8h11A1.5 1.5 0 0 1 23 9.5v14l-1.75-1.5-1.75 1.5-1.75-1.5-1.75 1.5-1.75-1.5-1.75 1.5-1.75-1.5L9 23.5v-14A1.5 1.5 0 0 1 10.5 8Z"
        fill="white"
      />
      <path d="M12.5 12.5h7M12.5 15.75h7M12.5 19h4" stroke="var(--primary)" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ className, compacto }: { className?: string; compacto?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMarca />
      {!compacto && (
        <span className="text-[15px] font-semibold tracking-tight">
          Comanda<span className="ml-1 font-medium text-muted-foreground">ERP</span>
        </span>
      )}
    </span>
  );
}
