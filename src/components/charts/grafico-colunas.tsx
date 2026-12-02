"use client";

import { useId, useState } from "react";
import { eixoReais, reais } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { escalaBonita, indicesRotulados } from "./escala";

export type PontoColuna = {
  chave: string;
  rotulo: string; // rótulo curto do eixo X
  detalhe: string; // data por extenso no tooltip
  valor: number; // centavos
  extra?: string; // linha secundária no tooltip (ex.: "32 pedidos")
  parcial?: boolean; // período ainda em andamento (hoje)
};

/**
 * Colunas de uma série (faturamento diário). HTML/CSS puro: responsivo sem
 * medir o container. Hover e teclado (← →) mostram o mesmo tooltip.
 */
export function GraficoColunas({
  dados,
  altura,
  rotulo,
}: {
  dados: PontoColuna[];
  /** Altura fixa em px; sem ela o gráfico ocupa o espaço livre do card (mín. 220px). */
  altura?: number;
  rotulo: string;
}) {
  const [ativo, setAtivo] = useState<number | null>(null);
  const idLive = useId();
  const { max, ticks } = escalaBonita(Math.max(...dados.map((d) => d.valor), 0));
  const compacto = max >= 1_000_000;
  const rotulados = indicesRotulados(dados.length);
  const n = dados.length;
  const pontoAtivo = ativo !== null ? dados[ativo] : null;

  function teclado(e: React.KeyboardEvent) {
    if (!n) return;
    const atual = ativo ?? n - 1;
    const mapa: Record<string, number> = {
      ArrowLeft: Math.max(0, atual - 1),
      ArrowRight: Math.min(n - 1, atual + 1),
      Home: 0,
      End: n - 1,
    };
    if (e.key in mapa) {
      e.preventDefault();
      setAtivo(mapa[e.key]);
    } else if (e.key === "Escape") setAtivo(null);
  }

  return (
    <div
      className={cn(
        "relative rounded-md outline-none select-none focus-visible:ring-2 focus-visible:ring-ring/50",
        !altura && "min-h-[220px] flex-1",
      )}
      style={altura ? { height: altura } : undefined}
      tabIndex={0}
      role="group"
      aria-label={`${rotulo}. Use as setas para navegar pelos dias.`}
      aria-describedby={idLive}
      onKeyDown={teclado}
      onFocus={() => ativo === null && setAtivo(n - 1)}
      onBlur={() => setAtivo(null)}
    >
      {/* Eixo Y */}
      <div className="absolute top-0 bottom-6 left-0 w-14">
        {ticks.map((t) => (
          <span
            key={t}
            className="absolute right-2 translate-y-1/2 text-[11px] text-muted-foreground tabular-nums"
            style={{ bottom: `${(t / max) * 100}%` }}
          >
            {eixoReais(t, compacto)}
          </span>
        ))}
      </div>

      {/* Área de plotagem */}
      <div className="absolute top-0 right-0 bottom-6 left-14" onPointerLeave={() => setAtivo(null)}>
        {ticks.map((t) => (
          <div
            key={t}
            className={cn("absolute inset-x-0 h-px", t === 0 ? "bg-chart-axis/40" : "bg-chart-grid")}
            style={{ bottom: `${(t / max) * 100}%` }}
            aria-hidden
          />
        ))}
        <div className="absolute inset-0 flex items-end">
          {dados.map((d, i) => {
            const h = max ? (d.valor / max) * 100 : 0;
            return (
              <div
                key={d.chave}
                className="relative flex h-full flex-1 items-end justify-center px-px"
                onPointerEnter={() => setAtivo(i)}
                aria-hidden
              >
                <div
                  className={cn(
                    "w-full max-w-6 rounded-t-[4px] transition-[background-color,opacity] duration-150",
                    d.parcial ? "bg-primary/45" : "bg-primary",
                    ativo !== null && ativo !== i && "opacity-55",
                    ativo === i && "bg-primary-hover",
                  )}
                  style={{ height: `${Math.max(h, d.valor > 0 ? 1.5 : 0)}%` }}
                />
              </div>
            );
          })}
        </div>

        {dados.every((d) => d.valor === 0) && (
          <p className="absolute inset-0 flex items-center justify-center text-[13px] text-muted-foreground">
            Nenhuma venda no período. As colunas aparecem conforme os pedidos forem pagos.
          </p>
        )}

        {pontoAtivo && ativo !== null && (
          <Tooltip
            esquerda={((ativo + 0.5) / n) * 100}
            base={max ? (pontoAtivo.valor / max) * 100 : 0}
            alinhamento={ativo < n * 0.15 ? "inicio" : ativo > n * 0.85 ? "fim" : "centro"}
          >
            <p className="text-sm font-semibold tabular-nums">{reais(pontoAtivo.valor)}</p>
            <p className="text-xs text-muted-foreground">
              {pontoAtivo.detalhe}
              {pontoAtivo.parcial && " · parcial"}
            </p>
            {pontoAtivo.extra && <p className="text-xs text-muted-foreground">{pontoAtivo.extra}</p>}
          </Tooltip>
        )}
      </div>

      {/* Eixo X */}
      <div className="absolute right-0 bottom-0 left-14 flex h-6 items-end" aria-hidden>
        {dados.map((d, i) => (
          <div key={d.chave} className="relative flex-1">
            {rotulados.has(i) && (
              <span className="absolute left-1/2 -translate-x-1/2 text-[11px] whitespace-nowrap text-muted-foreground">
                {d.rotulo}
              </span>
            )}
          </div>
        ))}
      </div>

      <p id={idLive} className="sr-only" aria-live="polite">
        {pontoAtivo ? `${pontoAtivo.detalhe}: ${reais(pontoAtivo.valor)}` : ""}
      </p>
    </div>
  );
}

export function Tooltip({
  esquerda,
  base,
  topo,
  alinhamento,
  children,
}: {
  esquerda: number;
  base?: number;
  topo?: number;
  alinhamento: "inicio" | "centro" | "fim";
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "pointer-events-none absolute z-10 min-w-32 rounded-lg border bg-popover px-3 py-2 text-popover-foreground shadow-pop",
        alinhamento === "centro" && "-translate-x-1/2",
        alinhamento === "fim" && "-translate-x-full",
      )}
      style={{
        left: `${esquerda}%`,
        ...(topo !== undefined ? { top: `calc(${topo}% + 12px)` } : { bottom: `calc(${Math.min(base ?? 0, 70)}% + 10px)` }),
      }}
    >
      {children}
    </div>
  );
}
