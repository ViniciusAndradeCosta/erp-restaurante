"use client";

import { useMemo, useState } from "react";
import { Search, Store } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Segmentado, Switch } from "@/components/ui/controles";
import { EmptyState } from "@/components/ui/feedback";
import { Input } from "@/components/ui/input";
import { TBody, TD, TH, THead, TR, Tabela } from "@/components/ui/tabela";
import { data, numero, reais } from "@/lib/formato";
import { contem } from "@/lib/utils";
import type { DadosAdmin } from "../queries";

const STATUS: Record<string, { rotulo: string; tom: "success" | "info" | "danger" | "neutral" }> = {
  ATIVA: { rotulo: "Ativa", tom: "success" },
  TRIAL: { rotulo: "Em teste", tom: "info" },
  INADIMPLENTE: { rotulo: "Inadimplente", tom: "danger" },
  CANCELADA: { rotulo: "Cancelada", tom: "neutral" },
};

export function TabelaAssinantes({ restaurantes }: { restaurantes: DadosAdmin["restaurantes"] }) {
  const [busca, setBusca] = useState("");
  const [status, setStatus] = useState("TODOS");
  const [demos, setDemos] = useState(false);
  const visiveis = useMemo(
    () =>
      restaurantes.filter(
        (r) => (demos || !r.demo) && (status === "TODOS" || r.status === status) && contem(r.nome, busca),
      ),
    [restaurantes, busca, status, demos],
  );

  return (
    <div className="overflow-hidden rounded-xl border bg-card shadow-card">
      <div className="flex flex-wrap items-center gap-2 border-b p-3">
        <Segmentado
          tamanho="sm"
          rotulo="Situação"
          valor={status}
          aoMudar={setStatus}
          opcoes={[
            { valor: "TODOS", rotulo: "Todos" },
            { valor: "ATIVA", rotulo: "Ativas" },
            { valor: "TRIAL", rotulo: "Em teste" },
            { valor: "INADIMPLENTE", rotulo: "Inadimplentes" },
          ]}
        />
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          <Switch checked={demos} onCheckedChange={setDemos} aria-label="Mostrar demonstrações" />
          Mostrar demonstrações
        </label>
        <Input
          wrapperClassName="w-full sm:ml-auto sm:w-64"
          className="h-8"
          icone={<Search />}
          placeholder="Buscar restaurante"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          aria-label="Buscar restaurante"
        />
      </div>
      {visiveis.length === 0 ? (
        <EmptyState compacto icone={<Store />} titulo="Nenhum assinante encontrado" descricao="Ajuste os filtros ou aguarde novos cadastros." />
      ) : (
        <Tabela>
          <THead>
            <tr>
              <TH>Restaurante</TH>
              <TH>Plano</TH>
              <TH>Situação</TH>
              <TH className="text-right">Usuários</TH>
              <TH className="text-right">Pedidos</TH>
              <TH>Desde</TH>
            </tr>
          </THead>
          <TBody>
            {visiveis.map((r) => (
              <TR key={r.id}>
                <TD className="font-medium">
                  {r.nome} {r.demo && <Badge className="ml-1.5">Demo</Badge>}
                </TD>
                <TD>
                  {r.plano} <span className="text-xs text-muted-foreground tabular-nums">· {reais(r.preco)}</span>
                </TD>
                <TD>
                  <Badge tom={STATUS[r.status].tom} ponto>
                    {STATUS[r.status].rotulo}
                  </Badge>
                  {r.status === "TRIAL" && r.fimTrial && (
                    <span className="ml-2 text-xs text-muted-foreground">até {data(new Date(r.fimTrial))}</span>
                  )}
                </TD>
                <TD className="text-right tabular-nums">{r.usuarios}</TD>
                <TD className="text-right tabular-nums">{numero(r.pedidos)}</TD>
                <TD className="text-muted-foreground tabular-nums">{data(new Date(r.criadoEm))}</TD>
              </TR>
            ))}
          </TBody>
        </Tabela>
      )}
    </div>
  );
}
