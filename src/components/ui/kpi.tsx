import Link from "next/link";
import { ArrowDownRight, ArrowRight, ArrowUpRight } from "lucide-react";
import { variacao } from "@/lib/formato";
import { cn } from "@/lib/utils";

/**
 * Variação percentual: a cor diz se é BOM ou RUIM (não só a direção),
 * e a seta + o sinal garantem leitura sem depender da cor.
 */
export function Delta({
  valor,
  inverso,
  className,
}: {
  valor: number | null;
  /** true quando subir é ruim (despesas, atrasos). */
  inverso?: boolean;
  className?: string;
}) {
  if (valor === null || !Number.isFinite(valor)) {
    return (
      <span
        className={cn("inline-flex items-center rounded-md bg-muted px-1.5 py-0.5 text-xs font-semibold text-muted-foreground", className)}
        title="Sem dados no período anterior para comparar"
      >
        —
      </span>
    );
  }
  const neutro = Math.abs(valor) < 0.005;
  const bom = neutro ? null : inverso ? valor < 0 : valor > 0;
  const Icone = neutro ? ArrowRight : valor > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 rounded-md px-1 py-0.5 text-xs font-semibold tabular-nums",
        bom === null && "bg-muted text-muted-foreground",
        bom === true && "bg-success-soft text-success-soft-foreground",
        bom === false && "bg-danger-soft text-danger-soft-foreground",
        className,
      )}
    >
      <Icone className="size-3.5" aria-hidden />
      {neutro ? "0%" : variacao(valor)}
    </span>
  );
}

/** Mini tendência: linha recessiva e o período atual destacado no acento. */
export function Sparkline({ valores, className, rotulo }: { valores: number[]; className?: string; rotulo?: string }) {
  if (valores.length < 2) return null;
  const max = Math.max(...valores);
  const min = Math.min(...valores);
  const faixa = max - min || 1;
  const pontos = valores.map((v, i) => ({
    x: (i / (valores.length - 1)) * 100,
    y: 28 - ((v - min) / faixa) * 24 - 2,
  }));
  const linha = pontos.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" ");
  const area = `${linha} L100,32 L0,32 Z`;
  const ultimo = pontos[pontos.length - 1];
  return (
    <div className={cn("relative h-8 w-full", className)} role="img" aria-label={rotulo}>
      <svg viewBox="0 0 100 32" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" aria-hidden>
        <path d={area} fill="var(--primary)" fillOpacity={0.07} />
        <path
          d={linha}
          fill="none"
          stroke="var(--chart-axis)"
          strokeOpacity={0.7}
          strokeWidth={1.5}
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <span
        className="absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary ring-2 ring-card"
        style={{ left: `${ultimo.x}%`, top: `${(ultimo.y / 32) * 100}%` }}
        aria-hidden
      />
    </div>
  );
}

export function KpiCard({
  rotulo,
  valor,
  delta,
  inverso,
  comparacao,
  icone,
  tendencia,
  rodape,
  href,
  destaque,
  className,
}: {
  rotulo: string;
  valor: React.ReactNode;
  delta?: number | null;
  inverso?: boolean;
  comparacao?: string;
  icone?: React.ReactNode;
  tendencia?: number[];
  rodape?: React.ReactNode;
  href?: string;
  destaque?: "danger" | "warning";
  className?: string;
}) {
  const conteudo = (
    <>
      <div className="flex items-start justify-between gap-2">
        <p className="text-[13px] font-medium text-muted-foreground">{rotulo}</p>
        {icone && (
          <span
            className={cn(
              "flex size-7 items-center justify-center rounded-lg [&_svg]:size-4",
              destaque === "danger"
                ? "bg-danger-soft text-danger"
                : destaque === "warning"
                  ? "bg-warning-soft text-warning-soft-foreground"
                  : "bg-muted text-muted-foreground",
            )}
          >
            {icone}
          </span>
        )}
      </div>
      {/* Valor de destaque: figuras proporcionais (tabular só em colunas). */}
      <p className="mt-1.5 text-2xl font-semibold tracking-tight">{valor}</p>
      {(delta !== undefined || comparacao) && (
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          {delta !== undefined && <Delta valor={delta} inverso={inverso} />}
          {comparacao && <span className="text-xs text-muted-foreground">{comparacao}</span>}
        </div>
      )}
      {tendencia && <Sparkline valores={tendencia} className="mt-3" rotulo={`Tendência de ${rotulo}`} />}
      {rodape && <div className="mt-3 text-xs text-muted-foreground">{rodape}</div>}
    </>
  );
  const classes = cn(
    "group relative block rounded-xl border bg-card p-4 shadow-card transition-[border-color,box-shadow]",
    href && "hover:border-input hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none",
    className,
  );
  return href ? (
    <Link href={href} className={classes}>
      {conteudo}
    </Link>
  ) : (
    <div className={classes}>{conteudo}</div>
  );
}

export function PageHeader({
  titulo,
  descricao,
  acoes,
  voltar,
  children,
  className,
}: {
  titulo: React.ReactNode;
  descricao?: React.ReactNode;
  acoes?: React.ReactNode;
  voltar?: { href: string; rotulo: string };
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="min-w-0">
        {voltar && (
          <Link
            href={voltar.href}
            className="mb-2 inline-flex items-center gap-1 text-[13px] text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowRight className="size-3.5 rotate-180" />
            {voltar.rotulo}
          </Link>
        )}
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{titulo}</h1>
        {descricao && <p className="mt-1 text-sm text-muted-foreground">{descricao}</p>}
        {children}
      </div>
      {acoes && <div className="flex shrink-0 flex-wrap items-center gap-2">{acoes}</div>}
    </div>
  );
}
