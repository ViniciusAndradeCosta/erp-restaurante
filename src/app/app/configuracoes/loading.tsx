import { Skeleton } from "@/components/ui/feedback";
import { SkeletonCabecalho, SkeletonCard } from "@/components/ui/skeletons";

export default function Carregando() {
  return (
    <div aria-busy aria-label="Carregando configurações">
      <SkeletonCabecalho acoes={0} />
      <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
        <div className="grid content-start gap-1">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-9 w-full" />
          ))}
        </div>
        <SkeletonCard altura="h-48" />
      </div>
    </div>
  );
}
