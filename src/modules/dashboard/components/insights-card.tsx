import Link from "next/link";
import {
  ArrowRight,
  BookOpenText,
  CircleCheckBig,
  ClipboardList,
  Crown,
  Landmark,
  Package,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { Contador } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";
import { cn } from "@/lib/utils";
import type { Insight } from "../insights";

const ICONES: Record<Insight["icone"], React.ElementType> = {
  financeiro: Landmark,
  estoque: Package,
  tendencia: TrendingUp,
  queda: TrendingDown,
  pedido: ClipboardList,
  caixa: Wallet,
  assinatura: Crown,
  cardapio: BookOpenText,
};

const TOM: Record<Insight["tom"], { caixa: string; rotulo: string }> = {
  danger: { caixa: "bg-danger-soft text-danger", rotulo: "Risco" },
  warning: { caixa: "bg-warning-soft text-warning-soft-foreground", rotulo: "Atenção" },
  success: { caixa: "bg-success-soft text-success", rotulo: "Oportunidade" },
  info: { caixa: "bg-info-soft text-info", rotulo: "Informação" },
};

/** Alertas proativos: riscos e oportunidades com o próximo passo a um clique. */
export function InsightsCard({ insights, className }: { insights: Insight[]; className?: string }) {
  const urgentes = insights.filter((i) => i.tom === "danger" || i.tom === "warning").length;
  return (
    <Card className={cn("flex flex-col", className)}>
      <CardHeader
        icone={<Sparkles />}
        titulo={
          <span className="flex items-center gap-2">
            Insights e alertas <Contador valor={urgentes} tom="danger" />
          </span>
        }
        descricao="O que merece sua atenção agora"
      />
      {insights.length === 0 ? (
        <EmptyState compacto icone={<CircleCheckBig />} titulo="Tudo em ordem por aqui" descricao="Nenhum risco ou pendência no momento. Avisamos assim que algo mudar." />
      ) : (
        <div className="px-3 pb-3">
          <ul className="grid gap-1">
            {insights.slice(0, VISIVEIS).map((i) => (
              <ItemInsight key={i.id} insight={i} />
            ))}
          </ul>
          {insights.length > VISIVEIS && (
            <details className="group/mais">
              <summary className="mx-2.5 mt-1 cursor-pointer list-none text-xs font-medium text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
                <span className="group-open/mais:hidden">Ver mais {insights.length - VISIVEIS} alertas</span>
                <span className="hidden group-open/mais:inline">Mostrar menos</span>
              </summary>
              <ul className="mt-1 grid gap-1">
                {insights.slice(VISIVEIS).map((i) => (
                  <ItemInsight key={i.id} insight={i} />
                ))}
              </ul>
            </details>
          )}
        </div>
      )}
    </Card>
  );
}

const VISIVEIS = 4;

function ItemInsight({ insight: i }: { insight: Insight }) {
  const Icone = ICONES[i.icone];
  const t = TOM[i.tom];
  const conteudo = (
    <>
      <span className={cn("mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg", t.caixa)}>
        <Icone className="size-4" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="sr-only">{t.rotulo}: </span>
        <span className="block text-[13px] leading-snug font-medium">{i.titulo}</span>
        <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{i.descricao}</span>
        {i.acao && (
          <span className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-primary">
            {i.acao.rotulo}
            <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" />
          </span>
        )}
      </span>
    </>
  );
  return (
    <li>
      {i.acao ? (
        <Link
          href={i.acao.href}
          className="group flex gap-3 rounded-lg p-2.5 transition-colors outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          {conteudo}
        </Link>
      ) : (
        <div className="flex gap-3 rounded-lg p-2.5">{conteudo}</div>
      )}
    </li>
  );
}
