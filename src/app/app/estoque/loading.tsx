import { SkeletonCabecalho, SkeletonKpis, SkeletonTabela } from "@/components/ui/skeletons";

export default function Carregando() {
  return (
    <div aria-busy aria-label="Carregando">
      <SkeletonCabecalho />
      <SkeletonKpis />
      <SkeletonTabela />
    </div>
  );
}
