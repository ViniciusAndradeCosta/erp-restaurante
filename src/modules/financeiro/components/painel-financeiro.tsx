"use client";

import { useMemo, useOptimistic, useState, useTransition } from "react";
import { ArrowDownToLine, ArrowUpFromLine, Check, Ellipsis, Landmark, Pencil, Plus, RotateCcw, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useConfirmar } from "@/components/providers/providers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Segmentado } from "@/components/ui/controles";
import { EmptyState } from "@/components/ui/feedback";
import { Input } from "@/components/ui/input";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@/components/ui/menu";
import { TBody, TD, TH, THead, TR, Tabela } from "@/components/ui/tabela";
import { DURACAO_DESFAZER, formData } from "@/hooks/use-acao";
import { diasEntre } from "@/lib/datas";
import { chaveData, reais, vencimentoRelativo } from "@/lib/formato";
import { cn, contem } from "@/lib/utils";
import { baixarLancamento, estornarLancamento, excluirLancamento } from "../actions";
import type { LancamentoListado } from "../queries";
import { rotuloSituacao, situacao } from "../regras";
import { LancamentoSheet, type LancamentoEdicao } from "./lancamento-sheet";

type FiltroTipo = "TODOS" | "PAGAR" | "RECEBER";
type FiltroSituacao = "abertos" | "vencidos" | "hoje" | "semana" | "pagos" | "todos";

export function PainelFinanceiro({
  lancamentos,
  hoje,
  tipoInicial,
  filtroInicial,
}: {
  lancamentos: LancamentoListado[];
  hoje: string;
  tipoInicial: FiltroTipo;
  filtroInicial: FiltroSituacao;
}) {
  const confirmar = useConfirmar();
  const [tipo, setTipo] = useState<FiltroTipo>(tipoInicial);
  const [filtro, setFiltro] = useState<FiltroSituacao>(filtroInicial);
  const [busca, setBusca] = useState("");
  const [edicao, setEdicao] = useState<LancamentoEdicao | null>(null);
  const [novo, setNovo] = useState(false);
  const [, iniciar] = useTransition();
  const [lista, aplicar] = useOptimistic(lancamentos, (atual, op: { id: string; pago: boolean | null }) =>
    op.pago === null ? atual.filter((l) => l.id !== op.id) : atual.map((l) => (l.id === op.id ? { ...l, pagoEm: op.pago ? new Date().toISOString() : null } : l)),
  );

  const comSituacao = useMemo(
    () => lista.map((l) => ({ ...l, situacao: situacao({ pagoEm: l.pagoEm ? new Date(l.pagoEm) : null, vencimento: new Date(`${l.vencimento}T00:00:00Z`) }, hoje) })),
    [lista, hoje],
  );
  const doTipo = comSituacao.filter((l) => tipo === "TODOS" || l.tipo === tipo);
  const contagem = {
    abertos: doTipo.filter((l) => l.situacao !== "pago").length,
    vencidos: doTipo.filter((l) => l.situacao === "vencido").length,
    hoje: doTipo.filter((l) => l.situacao === "hoje").length,
    semana: doTipo.filter((l) => l.situacao !== "pago" && diasEntre(hoje, l.vencimento) >= 0 && diasEntre(hoje, l.vencimento) <= 7).length,
    pagos: doTipo.filter((l) => l.situacao === "pago").length,
    todos: doTipo.length,
  };
  const visiveis = doTipo
    .filter((l) => {
      switch (filtro) {
        case "abertos":
          return l.situacao !== "pago";
        case "vencidos":
          return l.situacao === "vencido";
        case "hoje":
          return l.situacao === "hoje";
        case "semana":
          return l.situacao !== "pago" && diasEntre(hoje, l.vencimento) >= 0 && diasEntre(hoje, l.vencimento) <= 7;
        case "pagos":
          return l.situacao === "pago";
        default:
          return true;
      }
    })
    .filter((l) => contem(l.descricao, busca) || contem(l.contraparte, busca) || contem(l.categoria, busca))
    .sort((a, b) => (filtro === "pagos" ? (b.pagoEm ?? "").localeCompare(a.pagoEm ?? "") : a.vencimento.localeCompare(b.vencimento)));
  const totalFiltrado = visiveis.reduce((s, l) => s + (l.tipo === "PAGAR" ? -l.valorCentavos : l.valorCentavos), 0);

  function baixar(l: LancamentoListado, pagar: boolean) {
    iniciar(async () => {
      aplicar({ id: l.id, pago: pagar });
      const r = await (pagar ? baixarLancamento : estornarLancamento)(formData({ id: l.id }));
      if (!r.ok) return void toast.error(r.erro);
      if (!pagar) return void toast.success(r.mensagem);
      toast.success(r.mensagem, {
        description: l.descricao,
        duration: DURACAO_DESFAZER,
        action: {
          label: "Desfazer",
          onClick: () => void estornarLancamento(formData({ id: l.id })).then((d) => (d.ok ? toast.info("Baixa desfeita") : toast.error(d.erro))),
        },
      });
    });
  }

  async function excluir(l: LancamentoListado) {
    const ok = await confirmar({
      titulo: "Excluir lançamento?",
      descricao: `"${l.descricao}" de ${reais(l.valorCentavos)} será removido permanentemente.`,
      confirmar: "Excluir",
      perigo: true,
    });
    if (!ok) return;
    iniciar(async () => {
      aplicar({ id: l.id, pago: null });
      const r = await excluirLancamento(formData({ id: l.id }));
      if (r.ok) toast.success(r.mensagem);
      else toast.error(r.erro);
    });
  }

  const editar = (l: LancamentoListado) =>
    setEdicao({
      id: l.id,
      tipo: l.tipo,
      descricao: l.descricao,
      categoria: l.categoria,
      contraparte: l.contraparte,
      clienteId: l.clienteId,
      valorCentavos: l.valorCentavos,
      vencimento: l.vencimento,
      pago: Boolean(l.pagoEm),
      observacao: l.observacao,
    });

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Segmentado
          rotulo="Tipo"
          valor={tipo}
          aoMudar={setTipo}
          opcoes={[
            { valor: "TODOS", rotulo: "Todos" },
            { valor: "PAGAR", rotulo: "A pagar", icone: <ArrowUpFromLine /> },
            { valor: "RECEBER", rotulo: "A receber", icone: <ArrowDownToLine /> },
          ]}
        />
        <Input
          wrapperClassName="w-full sm:ml-auto sm:w-72"
          icone={<Search />}
          placeholder="Buscar descrição, fornecedor ou categoria"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          aria-label="Buscar lançamentos"
        />
        <Button onClick={() => setNovo(true)}>
          <Plus /> Novo lançamento
        </Button>
      </div>

      <div className="mb-4 flex flex-wrap gap-1.5" role="radiogroup" aria-label="Situação">
        {(
          [
            ["abertos", "Em aberto"],
            ["vencidos", "Vencidos"],
            ["hoje", "Vencem hoje"],
            ["semana", "Próximos 7 dias"],
            ["pagos", "Pagos/recebidos"],
            ["todos", "Todos"],
          ] as [FiltroSituacao, string][]
        ).map(([v, r]) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={filtro === v}
            onClick={() => setFiltro(v)}
            className={cn(
              "inline-flex h-7 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors",
              filtro === v ? "border-primary/40 bg-primary-soft text-primary-soft-foreground" : "text-muted-foreground hover:text-foreground",
              v === "vencidos" && contagem.vencidos > 0 && filtro !== v && "border-danger/30 text-danger",
            )}
          >
            {r}
            <span className="tabular-nums opacity-70">{contagem[v]}</span>
          </button>
        ))}
      </div>

      <div className="overflow-hidden rounded-xl border bg-card shadow-card">
        {visiveis.length === 0 ? (
          <EmptyState
            compacto={lancamentos.length > 0}
            icone={<Landmark />}
            titulo={lancamentos.length ? "Nenhum lançamento com esses filtros" : "Organize suas contas a pagar e a receber"}
            descricao={
              lancamentos.length
                ? "Tente outro filtro ou limpe a busca."
                : "Lance fornecedores, aluguel e repasses para ver o fluxo de caixa projetado e receber alertas de vencimento."
            }
          >
            {!lancamentos.length && (
              <Button onClick={() => setNovo(true)}>
                <Plus /> Criar primeiro lançamento
              </Button>
            )}
          </EmptyState>
        ) : (
          <Tabela>
            <THead>
              <tr>
                <TH>Descrição</TH>
                <TH>Vencimento</TH>
                <TH>Situação</TH>
                <TH className="text-right">Valor</TH>
                <TH className="w-px" />
              </tr>
            </THead>
            <TBody>
              {visiveis.map((l) => {
                const s = rotuloSituacao(l.situacao, l.tipo);
                return (
                  <TR key={l.id} className="cursor-pointer" onClick={() => editar(l)}>
                    <TD>
                      <div className="flex items-center gap-3">
                        <span
                          className={cn(
                            "flex size-8 shrink-0 items-center justify-center rounded-lg [&_svg]:size-4",
                            l.tipo === "PAGAR" ? "bg-muted text-muted-foreground" : "bg-success-soft text-success",
                          )}
                          aria-label={l.tipo === "PAGAR" ? "A pagar" : "A receber"}
                        >
                          {l.tipo === "PAGAR" ? <ArrowUpFromLine /> : <ArrowDownToLine />}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-medium">{l.descricao}</p>
                          <p className="truncate text-xs text-muted-foreground">
                            {[l.contraparte, l.categoria].filter(Boolean).join(" · ") || "—"}
                          </p>
                        </div>
                      </div>
                    </TD>
                    <TD className="whitespace-nowrap">
                      <p className="tabular-nums">{chaveData(l.vencimento)}</p>
                      {l.situacao !== "pago" && (
                        <p className={cn("text-xs", l.situacao === "vencido" ? "text-danger" : "text-muted-foreground")}>
                          {l.situacao === "vencido" ? `venceu ${vencimentoRelativo(l.vencimento, hoje)}` : vencimentoRelativo(l.vencimento, hoje)}
                        </p>
                      )}
                    </TD>
                    <TD>
                      <Badge tom={s.tom} ponto>
                        {s.rotulo}
                      </Badge>
                    </TD>
                    <TD className={cn("text-right font-medium whitespace-nowrap tabular-nums", l.tipo === "RECEBER" && "text-success")}>
                      {l.tipo === "PAGAR" ? "−" : "+"}
                      {reais(l.valorCentavos)}
                    </TD>
                    <TD onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1">
                        {l.situacao !== "pago" ? (
                          <Button tamanho="xs" variante="secondary" onClick={() => baixar(l, true)}>
                            <Check className="size-3.5" /> {l.tipo === "PAGAR" ? "Pagar" : "Receber"}
                          </Button>
                        ) : (
                          <Button tamanho="xs" variante="ghost" onClick={() => baixar(l, false)}>
                            <RotateCcw className="size-3.5" /> Estornar
                          </Button>
                        )}
                        <Menu>
                          <MenuTrigger asChild>
                            <Button tamanho="icon-xs" variante="ghost" aria-label="Mais ações">
                              <Ellipsis />
                            </Button>
                          </MenuTrigger>
                          <MenuContent>
                            <MenuItem onSelect={() => editar(l)}>
                              <Pencil /> Editar
                            </MenuItem>
                            <MenuSeparator />
                            <MenuItem tom="danger" onSelect={() => excluir(l)}>
                              <Trash2 /> Excluir
                            </MenuItem>
                          </MenuContent>
                        </Menu>
                      </div>
                    </TD>
                  </TR>
                );
              })}
            </TBody>
          </Tabela>
        )}
        {visiveis.length > 0 && (
          <div className="flex items-center justify-between border-t bg-muted/30 px-5 py-3 text-[13px]">
            <span className="text-muted-foreground">
              {visiveis.length} {visiveis.length === 1 ? "lançamento" : "lançamentos"}
            </span>
            <span>
              Saldo do filtro:{" "}
              <strong className={cn("tabular-nums", totalFiltrado < 0 ? "text-foreground" : "text-success")}>
                {totalFiltrado < 0 ? "−" : "+"}
                {reais(Math.abs(totalFiltrado))}
              </strong>
            </span>
          </div>
        )}
      </div>

      <LancamentoSheet aberto={novo} aoMudar={setNovo} tipoInicial={tipo === "RECEBER" ? "RECEBER" : "PAGAR"} />
      <LancamentoSheet aberto={Boolean(edicao)} aoMudar={(v) => !v && setEdicao(null)} lancamento={edicao} />
    </>
  );
}
