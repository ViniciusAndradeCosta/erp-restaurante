import { Sparkles, Star } from "lucide-react";
import { cn } from "@/lib/utils";
import { DEPOIMENTO, METRICAS, PROVA_SOCIAL } from "../vitrine";
import { PreviewProduto } from "./preview-produto";

/** Lado direito do login: proposta de valor, prova social e prévia do produto. */
export function VitrinePainel({ className }: { className?: string }) {
  return (
    <aside className={cn("relative flex-col justify-between overflow-hidden bg-zinc-950 p-10 text-white xl:p-14", className)}>
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 80% 60% at 85% 0%, oklch(0.45 0.21 277 / 0.55), transparent 65%), radial-gradient(ellipse 70% 50% at 0% 100%, oklch(0.45 0.13 200 / 0.3), transparent 60%)",
        }}
        aria-hidden
      />
      <div
        className="absolute inset-0 opacity-[0.06] [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]"
        style={{
          backgroundImage: "linear-gradient(white 1px, transparent 1px), linear-gradient(90deg, white 1px, transparent 1px)",
          backgroundSize: "44px 44px",
        }}
        aria-hidden
      />

      <div className="relative">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-xs font-medium text-white/80">
          <Sparkles className="size-3.5 text-indigo-300" />
          Novo: alertas inteligentes no painel
        </span>
        <h2 className="mt-6 max-w-lg text-3xl leading-tight font-semibold tracking-tight text-balance xl:text-[34px]">
          Seu restaurante no controle, do pedido ao caixa.
        </h2>
        <p className="mt-3 max-w-md text-[15px] text-white/65">
          Comandas, caixa, estoque e financeiro integrados, com alertas que avisam antes do problema acontecer.
        </p>
      </div>

      <div className="relative mx-auto my-10 w-full max-w-[480px]">
        <PreviewProduto />
      </div>

      <div className="relative grid gap-8">
        <dl className="grid grid-cols-3 gap-6 border-t border-white/10 pt-6">
          {METRICAS.map((m) => (
            <div key={m.rotulo}>
              <dt className="sr-only">{m.rotulo}</dt>
              <dd className="text-2xl font-semibold tracking-tight">{m.valor}</dd>
              <dd className="mt-1 text-xs text-white/55">{m.rotulo}</dd>
            </div>
          ))}
        </dl>
        <figure className="flex gap-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-indigo-400/20 text-sm font-semibold text-indigo-200">
            {DEPOIMENTO.nome
              .split(" ")
              .map((p) => p[0])
              .join("")}
          </span>
          <div>
            <blockquote className="text-sm leading-relaxed text-white/80">“{DEPOIMENTO.texto}”</blockquote>
            <figcaption className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-white/50">
              <span>
                <strong className="font-medium text-white/80">{DEPOIMENTO.nome}</strong> · {DEPOIMENTO.cargo}
              </span>
              <span className="flex items-center gap-1">
                <span className="flex text-amber-300" aria-hidden>
                  {Array.from({ length: 5 }, (_, i) => (
                    <Star key={i} className="size-3 fill-current" />
                  ))}
                </span>
                {PROVA_SOCIAL.avaliacao} · {PROVA_SOCIAL.restaurantes}
              </span>
            </figcaption>
          </div>
        </figure>
      </div>
    </aside>
  );
}
