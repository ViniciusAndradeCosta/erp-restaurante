"use client";

import { useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowRight, CalendarCheck2, Check, Landmark } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardFooter, CardHeader } from "@/components/ui/card";
import { Segmentado } from "@/components/ui/controles";
import { EmptyState } from "@/components/ui/feedback";
import { DURACAO_DESFAZER, formData } from "@/hooks/use-acao";
import { reais, vencimentoRelativo } from "@/lib/formato";
import { baixarLancamento, estornarLancamento } from "@/modules/financeiro/actions";

type Conta = {
  id: string;
  descricao: string;
  contraparte: string | null;
  valorCentavos: number;
  chave: string;
};

/** Contas que vencem hoje (e atrasadas), com baixa em 1 clique e "Desfazer". */
export function ContasDoDia({
  hoje,
  pagar,
  receber,
  totalPagar,
  totalReceber,
  quantidadePagar,
  quantidadeReceber,
}: {
  hoje: string;
  pagar: Conta[];
  receber: Conta[];
  totalPagar: number;
  totalReceber: number;
  quantidadePagar: number;
  quantidadeReceber: number;
}) {
  const [aba, setAba] = useState<"pagar" | "receber">(quantidadePagar || !quantidadeReceber ? "pagar" : "receber");
  const [, iniciar] = useTransition();
  const lista = aba === "pagar" ? pagar : receber;
  const [visiveis, ocultar] = useOptimistic(lista, (atual, id: string) => atual.filter((c) => c.id !== id));

  function baixar(c: Conta) {
    iniciar(async () => {
      ocultar(c.id);
      const r = await baixarLancamento(formData({ id: c.id }));
      if (!r.ok) {
        toast.error(r.erro);
        return;
      }
      toast.success(r.mensagem, {
        description: c.descricao,
        duration: DURACAO_DESFAZER,
        action: {
          label: "Desfazer",
          onClick: async () => {
            const d = await estornarLancamento(formData({ id: c.id }));
            if (d.ok) toast.info("Baixa desfeita");
            else toast.error(d.erro);
          },
        },
      });
    });
  }

  return (
    <Card className="flex flex-col">
      <CardHeader icone={<Landmark />} titulo="Contas do dia" descricao="Vencendo hoje e em atraso" />
      <div className="flex items-end justify-between gap-3 px-5 pb-2">
        <div>
          <p className="text-xs text-muted-foreground">Total {aba === "pagar" ? "a pagar" : "a receber"}</p>
          <p className="text-xl font-semibold tracking-tight">{reais(aba === "pagar" ? totalPagar : totalReceber)}</p>
        </div>
        <Segmentado
          tamanho="sm"
          rotulo="Tipo de conta"
          valor={aba}
          aoMudar={setAba}
          opcoes={[
            { valor: "pagar", rotulo: "A pagar", contagem: quantidadePagar },
            { valor: "receber", rotulo: "A receber", contagem: quantidadeReceber },
          ]}
        />
      </div>
      <div className="flex-1 px-3 pb-3">
        {visiveis.length === 0 ? (
          <EmptyState
            compacto
            icone={<CalendarCheck2 />}
            titulo={aba === "pagar" ? "Nada a pagar hoje" : "Nada a receber hoje"}
            descricao="As próximas contas aparecem no Financeiro."
          />
        ) : (
          <ul className="grid gap-0.5">
            {visiveis.map((c) => {
              const atrasada = c.chave < hoje;
              return (
                <li key={c.id} className="group flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-muted/60">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium">{c.descricao}</p>
                    <p className="flex items-center gap-1.5 truncate text-xs text-muted-foreground">
                      <Badge tom={atrasada ? "danger" : "warning"} className="h-4 px-1 text-[10px]">
                        {atrasada ? `Venceu ${vencimentoRelativo(c.chave, hoje)}` : "Hoje"}
                      </Badge>
                      {c.contraparte}
                    </p>
                  </div>
                  <span className="text-[13px] font-medium tabular-nums">{reais(c.valorCentavos)}</span>
                  <Button
                    tamanho="xs"
                    variante="secondary"
                    onClick={() => baixar(c)}
                    aria-label={`${aba === "pagar" ? "Marcar como paga" : "Marcar como recebida"}: ${c.descricao}`}
                  >
                    <Check className="size-3.5" />
                    {aba === "pagar" ? "Pagar" : "Receber"}
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <CardFooter>
        <Link
          href={`/app/financeiro?tipo=${aba === "pagar" ? "PAGAR" : "RECEBER"}`}
          className="flex items-center gap-1 font-medium text-foreground hover:text-primary"
        >
          Abrir financeiro <ArrowRight className="size-3.5" />
        </Link>
      </CardFooter>
    </Card>
  );
}
