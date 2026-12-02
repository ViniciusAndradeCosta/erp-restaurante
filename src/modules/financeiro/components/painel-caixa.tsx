"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  CircleDollarSign,
  CreditCard,
  History,
  Lock,
  LockOpen,
  QrCode,
  Receipt,
  Ticket,
  Wallet,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Campo } from "@/components/ui/campo";
import { Segmentado } from "@/components/ui/controles";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/feedback";
import { Input, InputDinheiro } from "@/components/ui/input";
import { KpiCard, PageHeader } from "@/components/ui/kpi";
import { TBody, TD, TH, THead, TR, Tabela } from "@/components/ui/tabela";
import { useAcao } from "@/hooks/use-acao";
import { dataHora, hora, percentual, reais, tempoDecorrido, tentarCentavos } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { ROTULO_FORMA } from "@/modules/vendas/regras";
import { abrirCaixa, fecharCaixa, movimentarCaixa } from "../caixa-actions";
import type { CaixaAtual, historicoCaixas } from "../queries";

type Historico = Awaited<ReturnType<typeof historicoCaixas>>;

const ICONE_FORMA: Record<string, React.ReactNode> = {
  PIX: <QrCode />,
  DINHEIRO: <Banknote />,
  CREDITO: <CreditCard />,
  DEBITO: <CreditCard />,
  VALE_REFEICAO: <Ticket />,
};

export function PainelCaixa({ caixa, historico, agora }: { caixa: CaixaAtual | null; historico: Historico; agora: number }) {
  const [dialogo, setDialogo] = useState<"abrir" | "movimento" | "fechar" | null>(null);
  const fechar = (v: boolean) => !v && setDialogo(null);

  return (
    <div className="animate-enter">
      <PageHeader
        titulo={
          <span className="flex items-center gap-2.5">
            Caixa
            {caixa ? (
              <Badge tom="success" ponto>
                Aberto
              </Badge>
            ) : (
              <Badge ponto>Fechado</Badge>
            )}
          </span>
        }
        descricao={
          caixa
            ? `Aberto por ${caixa.abertoPor} em ${dataHora(new Date(caixa.abertoEm))} (${tempoDecorrido(new Date(caixa.abertoEm), new Date(agora))}) com ${reais(caixa.abertura)} de troco.`
            : "Abra o caixa no início do expediente para receber pagamentos."
        }
        acoes={
          caixa ? (
            <>
              <Button variante="secondary" onClick={() => setDialogo("movimento")}>
                <ArrowUpRight /> Sangria / suprimento
              </Button>
              <Button onClick={() => setDialogo("fechar")}>
                <Lock /> Fechar caixa
              </Button>
            </>
          ) : (
            <Button onClick={() => setDialogo("abrir")}>
              <LockOpen /> Abrir caixa
            </Button>
          )
        }
      />

      {caixa ? (
        <>
          <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Resumo do caixa">
            <KpiCard rotulo="Total recebido" valor={reais(caixa.totalVendas)} icone={<CircleDollarSign />} rodape={`${caixa.quantidadePagamentos} pagamentos`} />
            <KpiCard rotulo="Esperado na gaveta" valor={reais(caixa.esperadoGaveta)} icone={<Wallet />} rodape="Abertura + dinheiro + suprimentos − sangrias" />
            <KpiCard rotulo="Sangrias" valor={reais(caixa.sangrias)} icone={<ArrowUpRight />} />
            <KpiCard rotulo="Suprimentos" valor={reais(caixa.suprimentos)} icone={<ArrowDownLeft />} />
          </section>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader icone={<Receipt />} titulo="Recebido por forma de pagamento" descricao="Participação no total do caixa" />
              <ul className="grid gap-3.5 px-5 pb-5">
                {[...caixa.porForma]
                  .sort((a, b) => b.valor - a.valor)
                  .map((f) => (
                    <li key={f.forma}>
                      <div className="mb-1.5 flex items-center gap-2 text-[13px]">
                        <span className="text-muted-foreground [&_svg]:size-4">{ICONE_FORMA[f.forma]}</span>
                        <span className="font-medium">{f.rotulo}</span>
                        <span className="ml-auto font-medium tabular-nums">{reais(f.valor)}</span>
                        <span className="w-12 text-right text-xs text-muted-foreground tabular-nums">
                          {caixa.totalVendas ? percentual(f.valor / caixa.totalVendas) : "0%"}
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-primary-soft">
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{ width: `${caixa.totalVendas ? (f.valor / caixa.totalVendas) * 100 : 0}%` }}
                        />
                      </div>
                    </li>
                  ))}
              </ul>
              <div className="mx-5 mb-5 grid gap-1.5 rounded-lg border bg-muted/30 p-4 text-[13px]">
                <p className="mb-1 font-medium">Gaveta (dinheiro)</p>
                <Linha rotulo="Abertura" valor={reais(caixa.abertura)} />
                <Linha rotulo="Vendas em dinheiro" valor={reais(caixa.dinheiro)} />
                <Linha rotulo="Suprimentos" valor={`+ ${reais(caixa.suprimentos)}`} />
                <Linha rotulo="Sangrias" valor={`− ${reais(caixa.sangrias)}`} />
                <div className="mt-1 border-t pt-2">
                  <Linha rotulo="Esperado" valor={reais(caixa.esperadoGaveta)} forte />
                </div>
              </div>
            </Card>

            <Card className="flex flex-col">
              <CardHeader icone={<History />} titulo="Movimentações" descricao="Pagamentos, sangrias e suprimentos deste caixa" />
              {caixa.timeline.length === 0 ? (
                <EmptyState compacto icone={<History />} titulo="Nenhuma movimentação ainda" descricao="Os pagamentos recebidos aparecem aqui em tempo real." />
              ) : (
                <ul className="max-h-[420px] divide-y overflow-y-auto border-t">
                  {caixa.timeline.map((m) => (
                    <li key={m.id} className="flex items-center gap-3 px-5 py-2.5 text-[13px]">
                      <span
                        className={cn(
                          "flex size-7 shrink-0 items-center justify-center rounded-md [&_svg]:size-3.5",
                          m.tipo === "PAGAMENTO" && "bg-success-soft text-success",
                          m.tipo === "SANGRIA" && "bg-warning-soft text-warning-soft-foreground",
                          m.tipo === "SUPRIMENTO" && "bg-info-soft text-info",
                        )}
                      >
                        {m.tipo === "PAGAMENTO" ? ICONE_FORMA[m.forma ?? "PIX"] : m.tipo === "SANGRIA" ? <ArrowUpRight /> : <ArrowDownLeft />}
                      </span>
                      <div className="min-w-0 flex-1">
                        {m.pedidoId ? (
                          <Link href={`/app/pedidos/${m.pedidoId}`} className="font-medium hover:text-primary">
                            {m.descricao}
                          </Link>
                        ) : (
                          <p className="font-medium">{m.tipo === "SANGRIA" ? "Sangria" : "Suprimento"}</p>
                        )}
                        <p className="truncate text-xs text-muted-foreground">
                          {m.tipo === "PAGAMENTO" && m.forma ? ROTULO_FORMA[m.forma] : m.descricao}
                        </p>
                      </div>
                      <span className="text-xs text-muted-foreground tabular-nums">{hora(new Date(m.quando))}</span>
                      <span className={cn("w-24 text-right font-medium tabular-nums", m.tipo === "SANGRIA" && "text-muted-foreground")}>
                        {m.tipo === "SANGRIA" ? "−" : "+"}
                        {reais(m.valor)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </>
      ) : (
        <Card className="mb-6">
          <EmptyState
            icone={<Wallet />}
            titulo="O caixa está fechado"
            descricao="Informe o troco inicial para começar a receber pagamentos. No fechamento, o sistema calcula quanto deve haver na gaveta."
          >
            <Button onClick={() => setDialogo("abrir")}>
              <LockOpen /> Abrir caixa agora
            </Button>
          </EmptyState>
        </Card>
      )}

      <Card className="mt-6">
        <CardHeader icone={<History />} titulo="Últimos fechamentos" descricao="Conferência entre o esperado e o contado na gaveta" />
        {historico.length === 0 ? (
          <p className="px-5 pb-5 text-[13px] text-muted-foreground">Os fechamentos de caixa aparecem aqui.</p>
        ) : (
          <Tabela>
            <THead>
              <tr>
                <TH>Período</TH>
                <TH>Responsável</TH>
                <TH className="text-right">Vendas</TH>
                <TH className="text-right">Esperado</TH>
                <TH className="text-right">Contado</TH>
                <TH className="text-right">Diferença</TH>
              </tr>
            </THead>
            <TBody>
              {historico.map((c) => (
                <TR key={c.id}>
                  <TD className="whitespace-nowrap tabular-nums">
                    {dataHora(new Date(c.abertoEm))} → {hora(new Date(c.fechadoEm))}
                  </TD>
                  <TD className="text-muted-foreground">{c.usuario}</TD>
                  <TD className="text-right tabular-nums">{reais(c.totalVendas)}</TD>
                  <TD className="text-right tabular-nums">{reais(c.esperado)}</TD>
                  <TD className="text-right tabular-nums">{reais(c.contado)}</TD>
                  <TD className="text-right">
                    {c.diferenca === 0 ? (
                      <Badge tom="success">Conferido</Badge>
                    ) : (
                      <Badge tom={c.diferenca < 0 ? "danger" : "warning"}>
                        {c.diferenca < 0 ? "Falta" : "Sobra"} {reais(Math.abs(c.diferenca))}
                      </Badge>
                    )}
                  </TD>
                </TR>
              ))}
            </TBody>
          </Tabela>
        )}
      </Card>

      <DialogAbrir aberto={dialogo === "abrir"} aoMudar={fechar} />
      {caixa && <DialogMovimento aberto={dialogo === "movimento"} aoMudar={fechar} />}
      {caixa && <DialogFechar aberto={dialogo === "fechar"} aoMudar={fechar} esperado={caixa.esperadoGaveta} />}
    </div>
  );
}

function Linha({ rotulo, valor, forte }: { rotulo: string; valor: string; forte?: boolean }) {
  return (
    <p className={cn("flex justify-between", forte && "font-semibold")}>
      <span className={forte ? undefined : "text-muted-foreground"}>{rotulo}</span>
      <span className="tabular-nums">{valor}</span>
    </p>
  );
}

function DialogAbrir({ aberto, aoMudar }: { aberto: boolean; aoMudar: (v: boolean) => void }) {
  const { onSubmit, pendente, erros } = useAcao(abrirCaixa, { aoSucesso: () => aoMudar(false) });
  return (
    <Dialog open={aberto} onOpenChange={aoMudar}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Abrir caixa</DialogTitle>
          <DialogDescription>Quanto há de troco na gaveta agora?</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-4">
          <Campo rotulo="Troco inicial" htmlFor="valor-abertura" erro={erros.valor} dica="Deixe em branco se a gaveta começa vazia.">
            <InputDinheiro id="valor-abertura" name="valor" placeholder="0,00" autoFocus invalido={Boolean(erros.valor)} />
          </Campo>
          <DialogFooter className="mt-0">
            <Button type="submit" carregando={pendente} className="w-full">
              <LockOpen /> Abrir caixa
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DialogMovimento({ aberto, aoMudar }: { aberto: boolean; aoMudar: (v: boolean) => void }) {
  const [tipo, setTipo] = useState<"SANGRIA" | "SUPRIMENTO">("SANGRIA");
  const { onSubmit, pendente, erros } = useAcao(movimentarCaixa, { aoSucesso: () => aoMudar(false) });
  return (
    <Dialog open={aberto} onOpenChange={aoMudar}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Movimentar caixa</DialogTitle>
          <DialogDescription>Sangria retira dinheiro da gaveta; suprimento adiciona troco.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-4">
          <input type="hidden" name="tipo" value={tipo} />
          <Segmentado
            rotulo="Tipo de movimento"
            valor={tipo}
            aoMudar={setTipo}
            className="w-full [&>button]:flex-1 [&>button]:justify-center"
            opcoes={[
              { valor: "SANGRIA", rotulo: "Sangria", icone: <ArrowUpRight /> },
              { valor: "SUPRIMENTO", rotulo: "Suprimento", icone: <ArrowDownLeft /> },
            ]}
          />
          <Campo rotulo="Valor" htmlFor="valor-mov" erro={erros.valor}>
            <InputDinheiro id="valor-mov" name="valor" placeholder="0,00" autoFocus invalido={Boolean(erros.valor)} />
          </Campo>
          <Campo rotulo="Motivo" htmlFor="motivo" opcional>
            <Input id="motivo" name="motivo" placeholder={tipo === "SANGRIA" ? "Ex.: depósito no banco" : "Ex.: reforço de troco"} />
          </Campo>
          <DialogFooter className="mt-0">
            <Button type="submit" carregando={pendente} className="w-full">
              Registrar {tipo === "SANGRIA" ? "sangria" : "suprimento"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DialogFechar({ aberto, aoMudar, esperado }: { aberto: boolean; aoMudar: (v: boolean) => void; esperado: number }) {
  const [valor, setValor] = useState("");
  const { onSubmit, pendente, erros } = useAcao(fecharCaixa, { aoSucesso: () => aoMudar(false) });
  const contado = tentarCentavos(valor);
  const diferenca = contado === null ? null : contado - esperado;
  return (
    <Dialog open={aberto} onOpenChange={aoMudar}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Fechar caixa</DialogTitle>
          <DialogDescription>Conte o dinheiro da gaveta e informe o valor. Comparamos com o esperado.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-4">
          <div className="flex items-center justify-between rounded-lg bg-muted/60 px-4 py-3">
            <span className="text-[13px] text-muted-foreground">Esperado na gaveta</span>
            <span className="text-lg font-semibold tabular-nums">{reais(esperado)}</span>
          </div>
          <Campo rotulo="Valor contado" htmlFor="valor-fechamento" erro={erros.valor}>
            <InputDinheiro
              id="valor-fechamento"
              name="valor"
              placeholder="0,00"
              value={valor}
              onChange={(e) => setValor(e.target.value)}
              autoFocus
              required
              invalido={Boolean(erros.valor)}
            />
          </Campo>
          {diferenca !== null && (
            <p
              className={cn(
                "flex items-center justify-between rounded-lg px-3 py-2 text-[13px] animate-enter",
                diferenca === 0 && "bg-success-soft text-success-soft-foreground",
                diferenca < 0 && "bg-danger-soft text-danger-soft-foreground",
                diferenca > 0 && "bg-warning-soft text-warning-soft-foreground",
              )}
              aria-live="polite"
            >
              {diferenca === 0 ? "Caixa conferido, sem diferença" : diferenca < 0 ? "Falta na gaveta" : "Sobra na gaveta"}
              {diferenca !== 0 && <strong className="tabular-nums">{reais(Math.abs(diferenca))}</strong>}
            </p>
          )}
          <DialogFooter className="mt-0">
            <Button type="submit" carregando={pendente} disabled={contado === null} className="w-full">
              <Lock /> Confirmar fechamento
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
