import { Skeleton } from "@/components/ui/feedback";
import { SkeletonCabecalho } from "@/components/ui/skeletons";

export default function Carregando() {
  return (
    <div aria-busy aria-label="Carregando mesas">
      <SkeletonCabecalho />
      <div className="mb-5 flex gap-2">
        <Skeleton className="h-9 w-96 max-w-full" />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
        {Array.from({ length: 12 }, (_, i) => (
          <Skeleton key={i} className="h-36 rounded-xl" />
        ))}
      </div>
    </div>
  );
}
