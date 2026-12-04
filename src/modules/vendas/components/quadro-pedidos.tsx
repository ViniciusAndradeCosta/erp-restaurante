"use client";

import { useMemo, useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import type { StatusPedido, TipoPedido } from "@prisma/client";
import { Armchair, Bell, Bike, ClipboardList, Columns3, List, Plus, Search, Store, Volume2, VolumeX } from "lucide-react";
import { toast } from "sonner";
import { useShell } from "@/components/layout/shell-context";
import { useConfirmar } from "@/components/providers/providers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Segmentado } from "@/components/ui/controles";
import { EmptyState, Kbd } from "@/components/ui/feedback";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/kpi";
import { TBody, TD, TH, THead, TR, Tabela } from "@/components/ui/tabela";
import { formData } from "@/hooks/use-acao";
import { hora, reais } from "@/lib/formato";
import { cn, contem } from "@/lib/utils";
import { OPERA_CAIXA, pode } from "@/lib/papeis";
import { cancelarPedido, moverStatus } from "../actions";
import type { PedidoEncerrado, PedidoQuadro } from "../queries";
import { PROXIMO_STATUS, ROTULO_FORMA, STATUS_PEDIDO, proximoStatus } from "../regras";
import { Kanban, type AcoesPedido } from "./kanban";
import { definirSom, desbloquearAudio, tocarAlerta, useSom } from "../som";
import { TempoPedido, useAgora } from "./tempo";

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
  const { abrirAcao, papel } = useShell();
  const agora = useAgora(agoraServidor);
  const [aba, setAba] = useState<"andamento" | "encerrados">("andamento");
  const [visao, setVisao] = useState<"quadro" | "lista">("quadro");
  const [tipo, setTipo] = useState<FiltroTipo>("TODOS");
  const [busca, setBusca] = useState("");
  const [, iniciar] = useTransition();
  const confirmar = useConfirmar();
  // Mudança de etapa aparece na hora; se o servidor recusar, o quadro volta sozinho ao estado real.
  const [pedidos, aplicar] = useOptimistic(emAndamento, (atual, m: { id: string; status: StatusPedido }) =>
    m.status === "CANCELADO"
      ? atual.filter((p) => p.id !== m.id)
      : atual.map((p) => (p.id === m.id ? { ...p, status: m.status, statusEm: new Date().toISOString() } : p)),
  );

  const filtrar = <T extends { numero: number; origem: string; tipo: TipoPedido }>(lista: T[]) =>
    lista.filter(
      (p) => (tipo === "TODOS" || p.tipo === tipo) && (contem(p.origem, busca) || String(p.numero).includes(busca.replace("#", ""))),
    );
  const visiveis = useMemo(() => filtrar(pedidos), [pedidos, tipo, busca]); // eslint-disable-line react-hooks/exhaustive-deps
  const fechados = useMemo(() => filtrar(encerrados), [encerrados, tipo, busca]); // eslint-disable-line react-hooks/exhaustive-deps
  const emAberto = pedidos.reduce((s, p) => s + p.total - p.pago, 0);
  const vendidoHoje = encerrados.filter((p) => p.status === "PAGO").reduce((s, p) => s + p.total, 0);

  function mover(p: PedidoQuadro, destino: StatusPedido, desfazendo = false) {
    const origem = p.status;
    iniciar(async () => {
      aplicar({ id: p.id, status: destino });
      const r = await moverStatus(formData({ pedidoId: p.id, status: destino }));
      if (!r.ok) toast.error(r.erro);
      else if (desfazendo) toast(r.mensagem);
      else toast.success(r.mensagem, { duration: 8000, action: { label: "Desfazer", onClick: () => mover({ ...p, status: destino }, origem, true) } });
    });
  }

  async function cancelar(p: PedidoQuadro) {
    if (p.pago > 0) return toast.error("Pedidos com pagamento registrado não podem ser cancelados");
    const ok = await confirmar({
      titulo: `Cancelar o pedido #${p.numero}?`,
      descricao: `${p.origem} · ${reais(p.total)}. O pedido sai do quadro e vai para os encerrados de hoje.`,
      confirmar: "Cancelar pedido",
      cancelar: "Manter pedido",
      perigo: true,
    });
    if (!ok) return;
    iniciar(async () => {
      aplicar({ id: p.id, status: "CANCELADO" });
      const r = await cancelarPedido(formData({ pedidoId: p.id }));
      if (r.ok) toast.success(r.mensagem);
      else toast.error(r.erro);
    });
  }

  const acoes: AcoesPedido = { mover, cancelar, podeCancelar: pode(papel, OPERA_CAIXA) };
  const avancar = (p: PedidoQuadro) => {
    const proximo = proximoStatus(p.status);
    if (proximo) mover(p, proximo);
  };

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
          <Kanban pedidos={visiveis} agora={agora} acoes={acoes} />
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
