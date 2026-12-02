"use client";

import { useState } from "react";
import { ChartColumn, Table2 } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { Segmentado } from "@/components/ui/controles";
import { cn } from "@/lib/utils";

/** Card de gráfico com a "visão de tabela" equivalente (acessível e exportável de cabeça). */
export function PainelGrafico({
  titulo,
  descricao,
  extra,
  grafico,
  tabela,
  rodape,
  className,
}: {
  titulo: React.ReactNode;
  descricao?: React.ReactNode;
  extra?: React.ReactNode;
  grafico: React.ReactNode;
  tabela: React.ReactNode;
  rodape?: React.ReactNode;
  className?: string;
}) {
  const [visao, setVisao] = useState<"grafico" | "tabela">("grafico");
  return (
    <Card className={cn("flex flex-col", className)}>
      <CardHeader
        titulo={titulo}
        descricao={descricao}
        acao={
          <Segmentado
            rotulo="Visualização"
            tamanho="sm"
            valor={visao}
            aoMudar={setVisao}
            opcoes={[
              { valor: "grafico", rotulo: <span className="sr-only">Gráfico</span>, icone: <ChartColumn /> },
              { valor: "tabela", rotulo: <span className="sr-only">Tabela</span>, icone: <Table2 /> },
            ]}
          />
        }
      >
        {extra}
      </CardHeader>
      <div className="flex flex-1 flex-col px-5 pb-4">
        {visao === "grafico" ? grafico : <div className="max-h-72 overflow-y-auto rounded-lg border">{tabela}</div>}
      </div>
      {rodape}
    </Card>
  );
}
