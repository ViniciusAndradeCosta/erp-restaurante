import { Skeleton } from "@/components/ui/feedback";
import { SkeletonCabecalho, SkeletonCard } from "@/components/ui/skeletons";

export default function Carregando() {
  return (
    <div aria-busy aria-label="Carregando pedido">
      <SkeletonCabecalho acoes={2} />
      <div className="flex gap-2">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-7 w-24 rounded-full" />
        ))}
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_400px]">
        <SkeletonCard altura="h-96" />
        <div className="grid content-start gap-4">
          <SkeletonCard altura="h-48" />
          <SkeletonCard altura="h-56" />
        </div>
      </div>
    </div>
  );
}
