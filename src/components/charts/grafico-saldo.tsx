"use client";

import { useId, useRef, useState } from "react";
import { eixoReais, reais } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { escalaBonita, indicesRotulados } from "./escala";
import { Tooltip } from "./grafico-colunas";

export type PontoSaldo = {
  chave: string;
  rotulo: string;
  detalhe: string;
  entradas: number;
  saidas: number;
  saldo: number; // acumulado
};

const LARGURA = 1000;

/**
 * Linha + área do saldo acumulado previsto. Abaixo de zero a linha e a área
 * mudam para o tom de alerta; o crosshair encaixa no dia mais próximo.
 */
export function GraficoSaldo({ dados, altura, rotulo }: { dados: PontoSaldo[]; altura?: number; rotulo: string }) {
  const [ativo, setAtivo] = useState<number | null>(null);
  const plot = useRef<HTMLDivElement>(null);
  const idLive = useId();
  const idClip = useId().replace(/:/g, "");
  const n = dados.length;
  const valores = dados.map((d) => d.saldo);
  const { min, max, ticks } = escalaBonita(Math.max(...valores, 0), Math.min(...valores, 0));
  const faixa = max - min || 1;
  const compacto = Math.max(Math.abs(min), Math.abs(max)) >= 1_000_000;
  const H = 100;
  const x = (i: number) => (n <= 1 ? 0 : (i / (n - 1)) * LARGURA);
  const y = (v: number) => H - ((v - min) / faixa) * H;
  const y0 = y(0);
  const linha = dados.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(d.saldo).toFixed(2)}`).join(" ");
  const area = `${linha} L${x(n - 1).toFixed(1)},${y0} L0,${y0} Z`;
  const temNegativo = min < 0;
  const rotulados = indicesRotulados(n);
  const pontoAtivo = ativo !== null ? dados[ativo] : null;

  function mover(e: React.PointerEvent) {
    const r = plot.current?.getBoundingClientRect();
    if (!r || n === 0) return;
    const i = Math.round(((e.clientX - r.left) / r.width) * (n - 1));
    setAtivo(Math.min(n - 1, Math.max(0, i)));
  }

  function teclado(e: React.KeyboardEvent) {
    const atual = ativo ?? 0;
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

  const pct = (v: number) => ((v - min) / faixa) * 100;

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
      onFocus={() => ativo === null && setAtivo(0)}
      onBlur={() => setAtivo(null)}
    >
      <div className="absolute top-2 bottom-6 left-0 w-16">
        {ticks.map((t) => (
          <span
            key={t}
            className="absolute right-2 translate-y-1/2 text-[11px] whitespace-nowrap text-muted-foreground tabular-nums"
            style={{ bottom: `${pct(t)}%` }}
          >
            {eixoReais(t, compacto)}
          </span>
        ))}
      </div>

      <div
        ref={plot}
        className="absolute top-2 right-1 bottom-6 left-16 touch-none"
        onPointerMove={mover}
        onPointerDown={mover}
        onPointerLeave={() => setAtivo(null)}
      >
        {ticks.map((t) => (
          <div
            key={t}
            className={cn("absolute inset-x-0 h-px", t === 0 ? "bg-chart-axis/50" : "bg-chart-grid")}
            style={{ bottom: `${pct(t)}%` }}
            aria-hidden
          />
        ))}

        <svg
          viewBox={`0 0 ${LARGURA} ${H}`}
          preserveAspectRatio="none"
          className="absolute inset-0 size-full overflow-visible"
          aria-hidden
        >
          <defs>
            <clipPath id={`${idClip}-acima`}>
              <rect x={-10} y={-10} width={LARGURA + 20} height={y0 + 10} />
            </clipPath>
            <clipPath id={`${idClip}-abaixo`}>
              <rect x={-10} y={y0} width={LARGURA + 20} height={H - y0 + 10} />
            </clipPath>
          </defs>
          <g clipPath={`url(#${idClip}-acima)`}>
            <path d={area} fill="var(--primary)" fillOpacity={0.1} />
            <path
              d={linha}
              fill="none"
              stroke="var(--primary)"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </g>
          {temNegativo && (
            <g clipPath={`url(#${idClip}-abaixo)`}>
              <path d={area} fill="var(--danger)" fillOpacity={0.12} />
              <path
                d={linha}
                fill="none"
                stroke="var(--danger)"
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            </g>
          )}
        </svg>

        {pontoAtivo && ativo !== null && (
          <>
            <div
              className="pointer-events-none absolute inset-y-0 w-px bg-chart-axis/60"
              style={{ left: `${(x(ativo) / LARGURA) * 100}%` }}
              aria-hidden
            />
            <span
              className={cn(
                "pointer-events-none absolute size-2.5 -translate-x-1/2 translate-y-1/2 rounded-full ring-2 ring-card",
                pontoAtivo.saldo < 0 ? "bg-danger" : "bg-primary",
              )}
              style={{ left: `${(x(ativo) / LARGURA) * 100}%`, bottom: `${pct(pontoAtivo.saldo)}%` }}
              aria-hidden
            />
            <Tooltip
              esquerda={(x(ativo) / LARGURA) * 100}
              topo={0}
              alinhamento={ativo < n * 0.2 ? "inicio" : ativo > n * 0.8 ? "fim" : "centro"}
            >
              <p className="text-xs text-muted-foreground">{pontoAtivo.detalhe}</p>
              <p className="text-sm font-semibold tabular-nums">{reais(pontoAtivo.saldo)}</p>
              <p className="text-[11px] text-muted-foreground">saldo acumulado</p>
              <div className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 border-t pt-1.5 text-xs">
                <span className="text-muted-foreground">Entradas</span>
                <span className="text-right font-medium tabular-nums">{reais(pontoAtivo.entradas)}</span>
                <span className="text-muted-foreground">Saídas</span>
                <span className="text-right font-medium tabular-nums">−{reais(pontoAtivo.saidas)}</span>
              </div>
            </Tooltip>
          </>
        )}
      </div>

      <div className="absolute right-1 bottom-0 left-16 h-6" aria-hidden>
        {dados.map((d, i) =>
          rotulados.has(i) ? (
            <span
              key={d.chave}
              className={cn(
                "absolute bottom-0 text-[11px] whitespace-nowrap text-muted-foreground",
                i === 0 ? "translate-x-0" : i === n - 1 ? "-translate-x-full" : "-translate-x-1/2",
              )}
              style={{ left: `${(x(i) / LARGURA) * 100}%` }}
            >
              {d.rotulo}
            </span>
          ) : null,
        )}
      </div>

      <p id={idLive} className="sr-only" aria-live="polite">
        {pontoAtivo ? `${pontoAtivo.detalhe}: saldo acumulado ${reais(pontoAtivo.saldo)}` : ""}
      </p>
    </div>
  );
}
