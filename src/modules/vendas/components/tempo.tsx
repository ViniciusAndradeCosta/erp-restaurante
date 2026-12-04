"use client";

import { useEffect, useState } from "react";
import type { StatusPedido, TipoPedido } from "@prisma/client";
import { Clock, Timer } from "lucide-react";
import { cn } from "@/lib/utils";
import { MINUTOS_ATRASO, STATUS_PEDIDO, metaEtapa, situacaoEtapa } from "../regras";

/** Relógio compartilhado que avança a cada 30s (parte do horário do servidor, sem divergir na hidratação). */
export function useAgora(inicial: number, intervalo = 30_000) {
  const [agora, setAgora] = useState(inicial);
  useEffect(() => {
    const t = setInterval(() => setAgora(Date.now()), intervalo);
    return () => clearInterval(t);
  }, [intervalo]);
  return agora;
}

/** Tempo desde a abertura, ficando âmbar e vermelho conforme o atraso. */
export function TempoPedido({ desde, agora, className }: { desde: string; agora: number; className?: string }) {
  const min = Math.max(0, Math.floor((agora - new Date(desde).getTime()) / 60000));
  const texto = min < 1 ? "agora" : min < 60 ? `${min} min` : `${Math.floor(min / 60)}h${String(min % 60).padStart(2, "0")}`;
  const tom = min >= MINUTOS_ATRASO ? "danger" : min >= MINUTOS_ATRASO * 0.6 ? "warning" : "neutral";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap tabular-nums",
        tom === "danger" && "bg-danger-soft text-danger-soft-foreground",
        tom === "warning" && "bg-warning-soft text-warning-soft-foreground",
        tom === "neutral" && "text-muted-foreground",
        className,
      )}
      title={tom === "danger" ? "Pedido atrasado" : undefined}
    >
      <Clock className="size-3" aria-hidden />
      {texto}
    </span>
  );
}

export const minutosDesde = (iso: string, agora: number) => Math.max(0, Math.floor((agora - new Date(iso).getTime()) / 60000));

const duracao = (min: number) => (min < 1 ? "agora" : min < 60 ? `${min} min` : `${Math.floor(min / 60)}h${String(min % 60).padStart(2, "0")}`);

/** Tempo na etapa atual comparado à meta da etapa (SLA); o total do pedido fica na dica. */
export function TempoEtapa({
  pedido: p,
  agora,
}: {
  pedido: { tipo: TipoPedido; status: StatusPedido; statusEm: string; criadoEm: string };
  agora: number;
}) {
  const min = minutosDesde(p.statusEm, agora);
  const meta = metaEtapa(p.tipo, p.status);
  const situacao = situacaoEtapa(min, meta);
  const etapa = STATUS_PEDIDO[p.status].rotulo.toLowerCase();
  const dica = [
    `${min < 1 ? "Chegou agora" : `Há ${duracao(min)}`} em ${etapa}${meta ? ` (meta: ${meta} min)` : ""}`,
    `Pedido aberto há ${duracao(minutosDesde(p.criadoEm, agora))}`,
  ].join(" · ");
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap tabular-nums",
        situacao === "atrasado" && "bg-danger-soft text-danger-soft-foreground",
        situacao === "alerta" && "bg-warning-soft text-warning-soft-foreground",
        (situacao === "ok" || situacao === null) && "text-muted-foreground",
      )}
      title={dica}
    >
      <Timer className="size-3" aria-hidden />
      <span className="sr-only">{dica}</span>
      <span aria-hidden>{duracao(min)}</span>
    </span>
  );
}
