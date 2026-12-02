import { Skeleton } from "@/components/ui/feedback";
import { SkeletonCard, SkeletonKpis } from "@/components/ui/skeletons";

export default function Carregando() {
  return (
    <div aria-busy aria-label="Carregando painel">
      <div className="mb-6 grid gap-2">
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <SkeletonKpis />
      <div className="mb-6 grid gap-4 xl:grid-cols-12">
        <SkeletonCard className="xl:col-span-8" altura="h-[220px]" />
        <SkeletonCard className="xl:col-span-4" altura="h-[220px]" />
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <SkeletonCard altura="h-40" />
        <SkeletonCard altura="h-40" />
        <SkeletonCard altura="h-40" />
      </div>
    </div>
  );
}
