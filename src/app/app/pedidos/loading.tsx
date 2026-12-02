import { Skeleton } from "@/components/ui/feedback";
import { SkeletonCabecalho } from "@/components/ui/skeletons";

export default function Carregando() {
  return (
    <div aria-busy aria-label="Carregando pedidos">
      <SkeletonCabecalho />
      <div className="mb-4 flex gap-2">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-9 w-72" />
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, c) => (
          <div key={c} className="grid content-start gap-2 rounded-xl border bg-muted/40 p-2">
            <Skeleton className="m-2 h-4 w-24" />
            {Array.from({ length: 3 - (c % 2) }, (_, i) => (
              <Skeleton key={i} className="h-32 w-full rounded-lg bg-card" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
