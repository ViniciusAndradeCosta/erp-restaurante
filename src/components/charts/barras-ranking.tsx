import Link from "next/link";
import { cn } from "@/lib/utils";

export type ItemRanking = {
  id: string;
  rotulo: string;
  valor: number;
  valorFormatado: string;
  detalhe?: string;
  href?: string;
};

/**
 * Lista de medidores (ranking): nome, barra e número por linha, barras
 * alinhadas num único eixo e uma só cor (a ordem já carrega o ranking).
 */
export function BarrasRanking({ itens, className }: { itens: ItemRanking[]; className?: string }) {
  const max = Math.max(...itens.map((i) => i.valor), 1);
  return (
    <ol className={cn("grid gap-3", className)}>
      {itens.map((item, posicao) => {
        const conteudo = (
          <>
            <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[13px]">
              <span className="flex min-w-0 items-baseline gap-2">
                <span className="w-4 shrink-0 text-xs text-muted-foreground tabular-nums">{posicao + 1}</span>
                <span className="truncate font-medium">{item.rotulo}</span>
              </span>
              <span className="shrink-0 font-medium tabular-nums">
                {item.valorFormatado}
                {item.detalhe && <span className="ml-1.5 font-normal text-muted-foreground">{item.detalhe}</span>}
              </span>
            </div>
            <div className="ml-6 h-1.5 overflow-hidden rounded-full bg-primary-soft">
              <div className="h-full rounded-full bg-primary" style={{ width: `${(item.valor / max) * 100}%` }} />
            </div>
          </>
        );
        return (
          <li key={item.id}>
            {item.href ? (
              <Link href={item.href} className="-m-1.5 block rounded-md p-1.5 transition-colors hover:bg-muted/60">
                {conteudo}
              </Link>
            ) : (
              conteudo
            )}
          </li>
        );
      })}
    </ol>
  );
}
