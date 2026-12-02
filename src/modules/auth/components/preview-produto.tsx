import { ArrowUpRight, CircleAlert, Command, TrendingUp, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

const BARRAS = [38, 52, 44, 61, 48, 72, 84, 57, 63, 69, 58, 77, 92, 81];

/** Prévia estilizada do produto (ilustração estática, sempre em tema escuro). */
export function PreviewProduto({ className }: { className?: string }) {
  return (
    <div className={cn("relative", className)}>
      <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-5 shadow-2xl shadow-black/40 backdrop-blur-md">
        <div className="flex items-center justify-between">
          <p className="text-xs font-medium text-white/60">Painel · Hoje</p>
          <span className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-300">
            <span className="relative flex size-1.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex size-1.5 rounded-full bg-emerald-400" />
            </span>
            Ao vivo
          </span>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-3">
          {[
            { r: "Faturamento", v: "R$ 4.872", d: "+12,4%" },
            { r: "Pedidos", v: "46", d: "+8,1%" },
            { r: "Ticket médio", v: "R$ 105,92", d: "+3,9%" },
          ].map((k) => (
            <div key={k.r} className="rounded-xl border border-white/[0.08] bg-white/[0.04] p-3">
              <p className="text-[11px] text-white/55">{k.r}</p>
              <p className="mt-1 text-[15px] font-semibold text-white">{k.v}</p>
              <p className="mt-0.5 flex items-center gap-0.5 text-[11px] font-medium text-emerald-300">
                <ArrowUpRight className="size-3" />
                {k.d}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-4 rounded-xl border border-white/[0.08] bg-white/[0.03] p-3">
          <p className="mb-2 text-[11px] text-white/55">Faturamento · 14 dias</p>
          <div className="flex h-20 items-end gap-[3px]">
            {BARRAS.map((h, i) => (
              <div
                key={i}
                className={cn("flex-1 rounded-t-[3px]", i === BARRAS.length - 1 ? "bg-indigo-300/50" : "bg-indigo-400")}
                style={{ height: `${h}%` }}
              />
            ))}
          </div>
        </div>

        <ul className="mt-4 grid gap-2 text-[12px]">
          <li className="flex items-center gap-2.5 rounded-lg bg-amber-400/10 px-3 py-2 text-amber-100">
            <TriangleAlert className="size-3.5 shrink-0 text-amber-300" />
            Muçarela acaba em ~1 dia no ritmo atual
          </li>
          <li className="flex items-center gap-2.5 rounded-lg bg-rose-400/10 px-3 py-2 text-rose-100">
            <CircleAlert className="size-3.5 shrink-0 text-rose-300" />3 contas vencem hoje · R$ 6.435,00
          </li>
          <li className="flex items-center gap-2.5 rounded-lg bg-emerald-400/10 px-3 py-2 text-emerald-100">
            <TrendingUp className="size-3.5 shrink-0 text-emerald-300" />
            Pizza Calabresa em alta: +38% na semana
          </li>
        </ul>
      </div>

      <div className="absolute -right-4 -bottom-5 flex rotate-[-2deg] items-center gap-2.5 rounded-xl border border-white/10 bg-zinc-900/95 px-3.5 py-2.5 text-[12px] text-white shadow-2xl shadow-black/50">
        <span className="flex items-center gap-0.5 rounded-md border border-white/15 bg-white/10 px-1.5 py-0.5 text-[11px] font-medium">
          <Command className="size-3" />K
        </span>
        <span className="text-white/80">Nova venda</span>
        <span className="text-white/35">↵</span>
      </div>
    </div>
  );
}
