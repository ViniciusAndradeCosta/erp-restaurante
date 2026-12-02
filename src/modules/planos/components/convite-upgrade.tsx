"use client";

import Link from "next/link";
import { ArrowRight, Crown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";
import { cn } from "@/lib/utils";
import { RECURSOS, type RecursoBloqueavel } from "../recursos";

const HREF_PLANOS = "/app/configuracoes?aba=assinatura";

/**
 * Convite de upgrade no lugar de um recurso que o plano não libera.
 * `plano` é o plano mais barato que libera o recurso (quando existe).
 * - "pagina": ocupa a área da tela (ex.: Financeiro);
 * - "compacto": dentro de gavetas e abas (ex.: ficha técnica);
 * - "faixa": um cartão em linha (ex.: painel).
 */
export function ConviteUpgrade({
  recurso,
  plano,
  variante = "pagina",
  aoNavegar,
  className,
}: {
  recurso: RecursoBloqueavel;
  plano?: string;
  variante?: "pagina" | "compacto" | "faixa";
  aoNavegar?: () => void;
  className?: string;
}) {
  const r = RECURSOS[recurso];
  const titulo = plano ? `${r.nome} faz parte do plano ${plano}` : `${r.nome} não faz parte do seu plano`;
  const botao = (
    <Button asChild variante={variante === "faixa" ? "secondary" : "primary"} tamanho={variante === "faixa" ? "sm" : "md"}>
      <Link href={HREF_PLANOS} onClick={aoNavegar}>
        {plano ? `Conhecer o plano ${plano}` : "Ver planos"} <ArrowRight />
      </Link>
    </Button>
  );

  if (variante === "faixa") {
    return (
      <Card className={cn("flex flex-wrap items-center gap-4 p-5", className)}>
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary [&_svg]:size-5">
          <Crown />
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 text-sm font-semibold tracking-tight">
            {r.nome} {plano && <Badge tom="primary">Plano {plano}</Badge>}
          </p>
          <p className="mt-0.5 text-[13px] text-muted-foreground">{r.beneficio}</p>
        </div>
        {botao}
      </Card>
    );
  }

  return (
    <div className={cn(variante === "pagina" && "rounded-xl border border-dashed bg-card", className)}>
      <EmptyState compacto={variante === "compacto"} icone={<Crown />} titulo={titulo} descricao={r.beneficio}>
        {botao}
      </EmptyState>
    </div>
  );
}
