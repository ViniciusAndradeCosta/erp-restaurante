import { cn } from "@/lib/utils";
import { NIVEL_ESTOQUE, type NivelEstoque } from "../regras";

const COR: Record<NivelEstoque, { trilho: string; barra: string }> = {
  esgotado: { trilho: "bg-danger-soft", barra: "bg-danger" },
  critico: { trilho: "bg-danger-soft", barra: "bg-danger" },
  atencao: { trilho: "bg-warning-soft", barra: "bg-warning" },
  ok: { trilho: "bg-success-soft", barra: "bg-success" },
};

/**
 * Medidor de estoque: a barra mostra a quantidade em relação a 2× o mínimo;
 * a cor carrega a severidade e o trilho é um tom mais claro da mesma cor.
 */
export function MedidorEstoque({
  quantidade,
  minimo,
  nivel,
  className,
}: {
  quantidade: number;
  minimo: number;
  nivel: NivelEstoque;
  className?: string;
}) {
  const referencia = Math.max(minimo * 2, quantidade, 0.0001);
  const pct = Math.max(nivel === "esgotado" ? 0 : 3, Math.min(100, (quantidade / referencia) * 100));
  const marca = minimo > 0 ? Math.min(100, (minimo / referencia) * 100) : null;
  return (
    <div
      className={cn("relative h-1.5 w-full rounded-full", COR[nivel].trilho, className)}
      role="meter"
      aria-valuenow={quantidade}
      aria-valuemin={0}
      aria-valuemax={referencia}
      aria-label={NIVEL_ESTOQUE[nivel].rotulo}
    >
      <div className={cn("h-full rounded-full", COR[nivel].barra)} style={{ width: `${pct}%` }} />
      {marca !== null && (
        <span
          className="absolute -top-0.5 h-2.5 w-px bg-foreground/40"
          style={{ left: `${marca}%` }}
          title="Estoque mínimo"
          aria-hidden
        />
      )}
    </div>
  );
}
