import { cn } from "@/lib/utils";
import { Skeleton } from "./feedback";

/** Blocos de carregamento no formato real das telas (sem "pulo" de layout). */
export function SkeletonCabecalho({ acoes = 1 }: { acoes?: number }) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <div className="grid gap-2">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <div className="flex gap-2">
        {Array.from({ length: acoes }, (_, i) => (
          <Skeleton key={i} className="h-9 w-32" />
        ))}
      </div>
    </div>
  );
}

export function SkeletonKpis({ quantidade = 4 }: { quantidade?: number }) {
  return (
    <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: quantidade }, (_, i) => (
        <div key={i} className="rounded-xl border bg-card p-4 shadow-card">
          <div className="flex justify-between">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="size-7 rounded-lg" />
          </div>
          <Skeleton className="mt-3 h-7 w-36" />
          <Skeleton className="mt-3 h-4 w-40" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonCard({ className, altura = "h-64" }: { className?: string; altura?: string }) {
  return (
    <div className={cn("rounded-xl border bg-card p-5 shadow-card", className)}>
      <Skeleton className="h-4 w-40" />
      <Skeleton className="mt-2 h-3 w-56" />
      <Skeleton className={cn("mt-5 w-full", altura)} />
    </div>
  );
}

export function SkeletonTabela({ linhas = 8, filtros = true }: { linhas?: number; filtros?: boolean }) {
  return (
    <>
      {filtros && (
        <div className="mb-4 flex flex-wrap gap-2">
          <Skeleton className="h-9 w-64" />
          <Skeleton className="h-9 w-40" />
          <Skeleton className="ml-auto h-9 w-56" />
        </div>
      )}
      <div className="overflow-hidden rounded-xl border bg-card shadow-card">
        <div className="border-b bg-muted/40 px-5 py-3">
          <Skeleton className="h-3 w-1/3" />
        </div>
        {Array.from({ length: linhas }, (_, i) => (
          <div key={i} className="flex items-center gap-4 border-b px-5 py-3.5 last:border-0">
            <Skeleton className="size-8 rounded-lg" />
            <div className="grid flex-1 gap-1.5">
              <Skeleton className="h-3.5 w-1/3" />
              <Skeleton className="h-3 w-1/4" />
            </div>
            <Skeleton className="h-5 w-20 rounded-md" />
            <Skeleton className="h-4 w-24" />
          </div>
        ))}
      </div>
    </>
  );
}
