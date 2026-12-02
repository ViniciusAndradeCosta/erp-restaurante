import { SkeletonCabecalho, SkeletonTabela } from "@/components/ui/skeletons";

export default function Carregando() {
  return (
    <div aria-busy aria-label="Carregando cardápio">
      <SkeletonCabecalho acoes={2} />
      <SkeletonTabela linhas={10} />
    </div>
  );
}
