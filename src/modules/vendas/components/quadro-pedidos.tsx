"use client";

import { useMemo, useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import type { StatusPedido, TipoPedido } from "@prisma/client";
import { ArrowRight, Armchair, Bell, Bike, ClipboardList, Columns3, List, Plus, Search, Store, Volume2, VolumeX } from "lucide-react";
import { toast } from "sonner";
import { useShell } from "@/components/layout/shell-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Segmentado } from "@/components/ui/controles";
import { EmptyState, Kbd } from "@/components/ui/feedback";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/kpi";
import { TBody, TD, TH, THead, TR, Tabela } from "@/components/ui/tabela";
import { tomSolido } from "@/components/ui/estilos";
import { formData } from "@/hooks/use-acao";
import { hora, reais } from "@/lib/formato";
import { cn, contem } from "@/lib/utils";
import { avancarStatus } from "../actions";
import type { PedidoEncerrado, PedidoQuadro } from "../queries";
import { FLUXO, PROXIMO_STATUS, ROTULO_FORMA, STATUS_PEDIDO, proximoStatus } from "../regras";
import { definirSom, desbloquearAudio, tocarAlerta, useSom } from "../som";
import { TempoPedido, useAgora } from "./tempo";

const ICONE_TIPO: Record<TipoPedido, React.ReactNode> = {
  MESA: <Armchair className="size-3.5" />,
  BALCAO: <Store className="size-3.5" />,
  DELIVERY: <Bike className="size-3.5" />,
};

type FiltroTipo = "TODOS" | TipoPedido;

export function QuadroPedidos({
  emAndamento,
  encerrados,
  agoraServidor,
}: {
  emAndamento: PedidoQuadro[];
  encerrados: PedidoEncerrado[];
  agoraServidor: number;
}) {
  const { abrirAcao } = useShell();
  const agora = useAgora(agoraServidor);
  const [aba, setAba] = useState<"andamento" | "encerrados">("andamento");
  const [visao, setVisao] = useState<"quadro" | "lista">("quadro");
  const [tipo, setTipo] = useState<FiltroTipo>("TODOS");
  const [busca, setBusca] = useState("");
  const [, iniciar] = useTransition();
  const [pedidos, avancarOtimista] = useOptimistic(emAndamento, (atual, id: string) =>
    atual.map((p) => (p.id === id ? { ...p, status: proximoStatus(p.status) ?? p.status } : p)),
  );

  const filtrar = <T extends { numero: number; origem: string; tipo: TipoPedido }>(lista: T[]) =>
    lista.filter(
      (p) => (tipo === "TODOS" || p.tipo === tipo) && (contem(p.origem, busca) || String(p.numero).includes(busca.replace("#", ""))),
    );
  const visiveis = useMemo(() => filtrar(pedidos), [pedidos, tipo, busca]); // eslint-disable-line react-hooks/exhaustive-deps
  const fechados = useMemo(() => filtrar(encerrados), [encerrados, tipo, busca]); // eslint-disable-line react-hooks/exhaustive-deps
  const emAberto = pedidos.reduce((s, p) => s + p.total - p.pago, 0);
  const vendidoHoje = encerrados.filter((p) => p.status === "PAGO").reduce((s, p) => s + p.total, 0);

  function avancar(p: PedidoQuadro) {
    iniciar(async () => {
      avancarOtimista(p.id);
      const r = await avancarStatus(formData({ pedidoId: p.id }));
      if (r.ok) toast.success(r.mensagem);
      else toast.error(r.erro);
    });
  }

  return (
    <div className="animate-enter">
      <PageHeader
        titulo="Pedidos"
        descricao={
          <>
            <span className="tabular-nums">{pedidos.length}</span> em andamento ·{" "}
            <span className="tabular-nums">{reais(emAberto)}</span> a receber ·{" "}
            <span className="tabular-nums">{reais(vendidoHoje)}</span> fechados hoje
          </>
        }
        acoes={
          <>
            <ControleSom />
            <Button asChild variante="secondary">
              <Link href="/app/mesas">
                <Armchair /> Mapa de mesas
              </Link>
            </Button>
            <Button onClick={() => abrirAcao("pedido")}>
              <Plus /> Novo pedido <Kbd className="ml-1 border-white/25 bg-white/15 text-primary-foreground">P</Kbd>
            </Button>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Segmentado
          rotulo="Situação"
          valor={aba}
          aoMudar={setAba}
          opcoes={[
            { valor: "andamento", rotulo: "Em andamento", contagem: pedidos.length },
            { valor: "encerrados", rotulo: "Encerrados hoje", contagem: encerrados.length },
          ]}
        />
        <Segmentado
          rotulo="Origem"
          valor={tipo}
          aoMudar={setTipo}
          opcoes={[
            { valor: "TODOS", rotulo: "Todos" },
            { valor: "MESA", rotulo: "Mesa", icone: <Armchair /> },
            { valor: "BALCAO", rotulo: "Balcão", icone: <Store /> },
            { valor: "DELIVERY", rotulo: "Delivery", icone: <Bike /> },
          ]}
        />
        <Input
          wrapperClassName="w-full sm:ml-auto sm:w-64"
          icone={<Search />}
          placeholder="Buscar nº, mesa ou cliente"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          aria-label="Buscar pedidos"
        />
        {aba === "andamento" && (
          <Segmentado
            rotulo="Visualização"
            valor={visao}
            aoMudar={setVisao}
            opcoes={[
              { valor: "quadro", rotulo: <span className="sr-only">Quadro</span>, icone: <Columns3 /> },
              { valor: "lista", rotulo: <span className="sr-only">Lista</span>, icone: <List /> },
            ]}
          />
        )}
      </div>

      {aba === "andamento" ? (
        pedidos.length === 0 ? (
          <div className="rounded-xl border border-dashed bg-card">
            <EmptyState
              icone={<ClipboardList />}
              titulo="Nenhum pedido em andamento"
              descricao="Abra uma comanda de mesa, balcão ou delivery. Os pedidos aparecem aqui por etapa, do pedido à entrega."
            >
              <Button onClick={() => abrirAcao("pedido")}>
                <Plus /> Abrir primeiro pedido
              </Button>
            </EmptyState>
          </div>
        ) : visao === "quadro" ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {FLUXO.map((status) => {
              const coluna = visiveis.filter((p) => p.status === status);
              return (
                <section key={status} className="flex min-h-40 flex-col rounded-xl border bg-muted/40 p-2" aria-label={STATUS_PEDIDO[status].rotulo}>
                  <header className="flex items-center gap-2 px-2 pt-1 pb-2.5">
                    <span className={cn("size-2 rounded-full", tomSolido[STATUS_PEDIDO[status].tom])} />
                    <h2 className="text-[13px] font-semibold">{STATUS_PEDIDO[status].rotulo}</h2>
                    <span className="text-xs text-muted-foreground tabular-nums">{coluna.length}</span>
                    <span className="ml-auto text-xs text-muted-foreground tabular-nums">
                      {reais(coluna.reduce((s, p) => s + p.total, 0))}
                    </span>
                  </header>
                  <div className="grid gap-2">
                    {coluna.map((p) => (
                      <CartaoPedido key={p.id} pedido={p} agora={agora} aoAvancar={() => avancar(p)} />
                    ))}
                    {coluna.length === 0 && (
                      <p className="rounded-lg border border-dashed px-3 py-6 text-center text-xs text-muted-foreground">
                        Nada nesta etapa
                      </p>
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        ) : (
          <ListaAndamento pedidos={visiveis} agora={agora} aoAvancar={avancar} />
        )
      ) : (
        <ListaEncerrados pedidos={fechados} />
      )}
    </div>
  );
}

/** Liga/desliga o alerta de pedido novo e permite testar o som (o clique já libera o áudio no navegador). */
function ControleSom() {
  const { ligado, liberado } = useSom();
  function testar() {
    desbloquearAudio();
    // O contexto de áudio pode levar um instante para sair de "suspenso".
    setTimeout(() => {
      if (!tocarAlerta()) toast.error("O navegador bloqueou o som. Clique na página e tente de novo.");
    }, 60);
  }
  return (
    <div className="flex items-center rounded-lg border bg-card shadow-xs">
      <Button
        variante="ghost"
        tamanho="sm"
        className="rounded-r-none"
        aria-pressed={ligado}
        title={ligado ? "Som de pedido novo ligado (clique para silenciar)" : "Som desligado (clique para ligar)"}
        onClick={() => {
          definirSom(!ligado);
          if (!ligado) testar();
        }}
      >
        {ligado ? <Volume2 /> : <VolumeX className="text-muted-foreground" />}
        <span className="hidden sm:inline">{ligado ? "Som" : "Mudo"}</span>
        {ligado && !liberado && <span className="size-1.5 rounded-full bg-warning" title="Clique em qualquer lugar da página para liberar o som" />}
      </Button>
      <Button variante="ghost" tamanho="icon-sm" className="rounded-l-none border-l" aria-label="Testar som" title="Testar som" onClick={testar}>
        <Bell />
      </Button>
    </div>
  );
}

function CartaoPedido({ pedido: p, agora, aoAvancar }: { pedido: PedidoQuadro; agora: number; aoAvancar: () => void }) {
  const qtdItens = p.itens.reduce((s, i) => s + i.quantidade, 0);
  // Pedido do cardápio digital ainda não aceito: chama atenção até alguém mandar para a cozinha.
  const aguardando = p.online && p.status === "ABERTO";
  return (
    <article
      className={cn(
        "group relative rounded-lg border bg-card p-3 shadow-xs transition-[box-shadow,border-color,transform] hover:-translate-y-px hover:border-input hover:shadow-md",
        aguardando && "animate-chegou border-primary/50 ring-1 ring-primary/25",
      )}
    >
      <Link href={`/app/pedidos/${p.id}`} className="absolute inset-0 z-0 rounded-lg" aria-label={`Abrir pedido ${p.numero}`} />
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[13px] font-semibold">
            <span className="tabular-nums">#{p.numero}</span>
            <span className="text-muted-foreground">{ICONE_TIPO[p.tipo]}</span>
            <span className="truncate font-medium">{p.origem}</span>
          </p>
          {p.entrega && (
            <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
              {p.online && <Badge tom="primary" ponto={aguardando}>{aguardando ? "Novo · online" : "Online"}</Badge>}
              {p.entrega.bairro && <span className="truncate">{p.entrega.bairro}</span>}
              {p.entrega.forma && (
                <span>
                  · {ROTULO_FORMA[p.entrega.forma]}
                  {p.entrega.trocoPara ? ` (troco p/ ${reais(p.entrega.trocoPara)})` : ""}
                </span>
              )}
            </p>
          )}
        </div>
        <TempoPedido desde={p.criadoEm} agora={agora} />
      </div>
      <ul className="mt-2 grid gap-0.5 text-xs text-muted-foreground">
        {p.itens.slice(0, 3).map((i) => (
          <li key={i.id} className="truncate">
            <span className="font-medium text-foreground tabular-nums">{i.quantidade}×</span> {i.nome}
            {i.observacao && <span className="text-warning-soft-foreground"> · {i.observacao}</span>}
          </li>
        ))}
        {p.itens.length > 3 && <li>+{p.itens.length - 3} itens</li>}
        {p.itens.length === 0 && <li className="italic">Sem itens ainda</li>}
      </ul>
      <div className="mt-3 flex items-center justify-between gap-2 border-t pt-2.5">
        <div className="min-w-0">
          <p className="text-[13px] font-semibold tabular-nums">{reais(p.total)}</p>
          <p className="text-[11px] text-muted-foreground tabular-nums">
            {p.pago > 0 ? `${reais(p.pago)} pago` : `${qtdItens} ${qtdItens === 1 ? "item" : "itens"}`}
          </p>
        </div>
        {PROXIMO_STATUS[p.status] && p.itens.length > 0 && (
          <Button tamanho="xs" variante="secondary" className="relative z-10" onClick={aoAvancar}>
            {PROXIMO_STATUS[p.status]}
            <ArrowRight className="size-3" />
          </Button>
        )}
      </div>
    </article>
  );
}

function ListaAndamento({ pedidos, agora, aoAvancar }: { pedidos: PedidoQuadro[]; agora: number; aoAvancar: (p: PedidoQuadro) => void }) {
  return (
    <div className="overflow-hidden rounded-xl border bg-card shadow-card">
      <Tabela>
        <THead>
          <tr>
            <TH>Pedido</TH>
            <TH>Situação</TH>
            <TH>Tempo</TH>
            <TH className="text-right">Itens</TH>
            <TH className="text-right">Total</TH>
            <TH className="w-px" />
          </tr>
        </THead>
        <TBody>
          {pedidos.map((p) => (
            <TR key={p.id}>
              <TD>
                <Link href={`/app/pedidos/${p.id}`} className="font-medium hover:text-primary">
                  <span className="tabular-nums">#{p.numero}</span> · {p.origem}
                </Link>
              </TD>
              <TD>
                <Badge tom={STATUS_PEDIDO[p.status].tom} ponto>
                  {STATUS_PEDIDO[p.status].rotulo}
                </Badge>
              </TD>
              <TD>
                <TempoPedido desde={p.criadoEm} agora={agora} />
              </TD>
              <TD className="text-right tabular-nums">{p.itens.reduce((s, i) => s + i.quantidade, 0)}</TD>
              <TD className="text-right font-medium tabular-nums">{reais(p.total)}</TD>
              <TD>
                {PROXIMO_STATUS[p.status] && p.itens.length > 0 && (
                  <Button tamanho="xs" variante="secondary" onClick={() => aoAvancar(p)}>
                    {PROXIMO_STATUS[p.status]}
                  </Button>
                )}
              </TD>
            </TR>
          ))}
        </TBody>
      </Tabela>
      {pedidos.length === 0 && <p className="p-8 text-center text-sm text-muted-foreground">Nenhum pedido com esses filtros.</p>}
    </div>
  );
}

function ListaEncerrados({ pedidos }: { pedidos: PedidoEncerrado[] }) {
  if (pedidos.length === 0) {
    return (
      <div className="rounded-xl border border-dashed bg-card">
        <EmptyState compacto icone={<ClipboardList />} titulo="Nenhum pedido encerrado hoje" descricao="Pedidos pagos ou cancelados hoje aparecem aqui." />
      </div>
    );
  }
  return (
    <div className="overflow-hidden rounded-xl border bg-card shadow-card">
      <Tabela>
        <THead>
          <tr>
            <TH>Pedido</TH>
            <TH>Situação</TH>
            <TH>Pagamento</TH>
            <TH>Fechado às</TH>
            <TH className="text-right">Itens</TH>
            <TH className="text-right">Total</TH>
          </tr>
        </THead>
        <TBody>
          {pedidos.map((p) => (
            <TR key={p.id}>
              <TD>
                <Link href={`/app/pedidos/${p.id}`} className="font-medium hover:text-primary">
                  <span className="tabular-nums">#{p.numero}</span> · {p.origem}
                </Link>
              </TD>
              <TD>
                <Badge tom={STATUS_PEDIDO[p.status as StatusPedido].tom} ponto>
                  {STATUS_PEDIDO[p.status as StatusPedido].rotulo}
                </Badge>
              </TD>
              <TD className="text-muted-foreground">{p.formas.map((f) => ROTULO_FORMA[f]).join(" + ") || "—"}</TD>
              <TD className="text-muted-foreground tabular-nums">{p.fechadoEm ? hora(new Date(p.fechadoEm)) : "—"}</TD>
              <TD className="text-right tabular-nums">{p.itens}</TD>
              <TD className={cn("text-right font-medium tabular-nums", p.status === "CANCELADO" && "text-muted-foreground line-through")}>
                {reais(p.total)}
              </TD>
            </TR>
          ))}
        </TBody>
      </Tabela>
    </div>
  );
}
