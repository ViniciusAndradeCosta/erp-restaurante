import Link from "next/link";
import { Coins } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardFooter, CardHeader } from "@/components/ui/card";
import { tomTexto } from "@/components/ui/estilos";
import { EmptyState } from "@/components/ui/feedback";
import { numero, reais } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { SITUACAO_MARGEM, pctCmv, situacaoMargem } from "@/modules/cardapio/lucro";
import type { MargensCardapio } from "@/modules/cardapio/margens";

const VISIVEIS = 5;

/** Quanto cada prato deixou de lucro bruto (preço − custo dos insumos) nos últimos 30 dias. */
export function LucroPratos({ margens: m, className }: { margens: MargensCardapio; className?: string }) {
  const vendidos = m.pratos.filter((p) => p.vendidos > 0);
  const media = m.cmvMedio !== null ? SITUACAO_MARGEM[situacaoMargem(m.cmvMedio, m.meta)] : null;
  return (
    <Card className={cn("flex flex-col", className)}>
      <CardHeader
        icone={<Coins />}
        titulo="Lucro por prato"
        descricao={`Últimos ${m.dias} dias, pelo custo atual dos insumos`}
        acao={
          media && m.cmvMedio !== null ? (
            <Badge tom={media.tom} ponto>
              CMV {pctCmv(m.cmvMedio)} · meta {m.meta}%
            </Badge>
          ) : undefined
        }
      />
      <div className="flex-1 px-5 pb-4">
        {m.pratos.length === 0 ? (
          <EmptyState
            compacto
            icone={<Coins />}
            titulo="Custos ainda não cadastrados"
            descricao="Informe o custo dos insumos no estoque e o lucro de cada prato aparece aqui."
          />
        ) : (
          <>
            <p className="mb-3 text-xs text-muted-foreground">
              Lucro bruto: <strong className="font-semibold text-foreground tabular-nums">{reais(m.lucroTotal)}</strong>
            </p>
            {vendidos.length === 0 ? (
              <p className="text-[13px] text-muted-foreground">Nenhuma venda com custo calculado no período.</p>
            ) : (
              <ul className="grid gap-2.5">
                {vendidos.slice(0, VISIVEIS).map((p) => {
                  const s = SITUACAO_MARGEM[situacaoMargem(p.cmv, m.meta)];
                  return (
                    <li key={p.id} className="flex items-center justify-between gap-3 text-[13px]">
                      <span className="min-w-0">
                        <span className="block truncate font-medium">
                          {p.nome}
                          {!p.completo && <span className="text-warning" title="Falta o custo de algum insumo">*</span>}
                        </span>
                        <span className="text-xs text-muted-foreground tabular-nums">
                          {numero(p.vendidos)} un. · {reais(p.lucroUnit)} por un.
                        </span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block font-semibold tabular-nums">{reais(p.lucro)}</span>
                        <span className={cn("text-[11px] tabular-nums", tomTexto[s.tom])}>CMV {pctCmv(p.cmv)}</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </div>
      {(m.acimaDaMeta.length > 0 || m.semCusto > 0) && (
        <CardFooter className="flex flex-wrap gap-x-4 gap-y-1">
          {m.acimaDaMeta.length > 0 && (
            <Link href="/app/cardapio?filtro=margem-baixa" className="font-medium text-foreground hover:text-primary">
              {m.acimaDaMeta.length} acima da meta →
            </Link>
          )}
          {m.semCusto > 0 && (
            <Link href="/app/estoque" className="hover:text-foreground">
              {m.semCusto} {m.semCusto === 1 ? "prato sem custo calculado" : "pratos sem custo calculado"}
            </Link>
          )}
        </CardFooter>
      )}
    </Card>
  );
}
