"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import type { StatusPedido, TipoPedido } from "@prisma/client";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MeasuringStrategy,
  MouseSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  pointerWithin,
  rectIntersection,
  type CollisionDetection,
  type KeyboardCoordinateGetter,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { Armchair, ArrowLeft, ArrowRight, Bike, ChefHat, Copy, ExternalLink, MoreHorizontal, Phone, Store, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Menu, MenuContent, MenuItem, MenuLabel, MenuSeparator, MenuTrigger } from "@/components/ui/menu";
import { tomSolido } from "@/components/ui/estilos";
import { reais } from "@/lib/formato";
import { cn } from "@/lib/utils";
import type { PedidoQuadro } from "../queries";
import { FLUXO, PROXIMO_STATUS, ROTULO_FORMA, STATUS_PEDIDO, metaEtapa, situacaoEtapa } from "../regras";
import { pausarPulso } from "./pulso-pedidos";
import { TempoEtapa, minutosDesde } from "./tempo";

export const ICONE_TIPO: Record<TipoPedido, React.ReactNode> = {
  MESA: <Armchair className="size-3.5" />,
  BALCAO: <Store className="size-3.5" />,
  DELIVERY: <Bike className="size-3.5" />,
};

const CANCELAR = "CANCELAR";

const ID_ZONA = "zona-cancelar-pedido";
const nada = () => () => {};

/** No teclado, as setas pulam de uma coluna (etapa) para a vizinha. */
const pularColuna: KeyboardCoordinateGetter = (evento, { context: { droppableRects, collisionRect } }) => {
  const passo = evento.code === "ArrowRight" || evento.code === "ArrowDown" ? 1 : evento.code === "ArrowLeft" || evento.code === "ArrowUp" ? -1 : 0;
  if (!passo || !collisionRect) return undefined;
  evento.preventDefault();
  const colunas = FLUXO.map((s) => droppableRects.get(s)).filter((r): r is NonNullable<typeof r> => Boolean(r));
  const cx = collisionRect.left + collisionRect.width / 2;
  const cy = collisionRect.top + collisionRect.height / 2;
  // Colunas lado a lado (desktop) ou em grade 2×2 (tablet): vale a que contém o centro do cartão.
  const atual = colunas.findIndex((r) => cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom);
  const alvo = colunas[Math.min(colunas.length - 1, Math.max(0, (atual < 0 ? 0 : atual) + passo))];
  return alvo ? { x: alvo.left + (alvo.width - collisionRect.width) / 2, y: alvo.top + 40 } : undefined;
};

/**
 * Vale o alvo sob o ponteiro; no teclado (sem ponteiro), o que mais cobre o cartão.
 * A faixa de cancelar é fixa na tela e flutua por cima das colunas: confere direto pelo
 * retângulo na tela (a medição do dnd-kit não acompanha elementos fixos com a página rolada).
 */
const colisao: CollisionDetection = (args) => {
  const ponto = args.pointerCoordinates;
  const zona = typeof document === "undefined" ? null : document.getElementById(ID_ZONA)?.getBoundingClientRect();
  if (ponto && zona && ponto.x >= zona.left && ponto.x <= zona.right && ponto.y >= zona.top && ponto.y <= zona.bottom) {
    return [{ id: CANCELAR }];
  }
  const sob = pointerWithin(args).filter((c) => c.id !== CANCELAR);
  return sob.length ? sob : rectIntersection(args).filter((c) => c.id !== CANCELAR);
};

export type AcoesPedido = {
  mover: (p: PedidoQuadro, destino: StatusPedido) => void;
  cancelar: (p: PedidoQuadro) => void;
  podeCancelar: boolean;
};

/**
 * Quadro por etapa com arrastar e soltar (mouse, toque e teclado).
 * A mudança aparece na hora (otimista) e volta sozinha se o servidor recusar.
 */
export function Kanban({ pedidos, agora, acoes }: { pedidos: PedidoQuadro[]; agora: number; acoes: AcoesPedido }) {
  const [arrastando, setArrastando] = useState<PedidoQuadro | null>(null);
  const retomar = useRef<(() => void) | null>(null);
  const noNavegador = useSyncExternalStore(nada, () => true, () => false);
  // O clique que o navegador dispara ao soltar o mouse não deve abrir o pedido.
  const recemSolto = useRef(false);
  const sensores = useSensors(
    // Arrasto só começa depois de mover alguns pixels: clique simples continua abrindo o pedido.
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // No toque, segurar um instante para arrastar; deslizar continua rolando a tela.
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: pularColuna }),
  );

  function inicio(e: DragStartEvent) {
    setArrastando(pedidos.find((p) => p.id === e.active.id) ?? null);
    retomar.current = pausarPulso(); // não recarregar o quadro no meio do arrasto
  }

  function soltar() {
    setArrastando(null);
    retomar.current?.();
    retomar.current = null;
    recemSolto.current = true;
    setTimeout(() => (recemSolto.current = false), 0);
  }

  function fim(e: DragEndEvent) {
    const p = pedidos.find((x) => x.id === e.active.id);
    const destino = e.over?.id;
    soltar();
    if (!p || !destino || destino === p.status) return;
    if (destino === CANCELAR) acoes.cancelar(p);
    else acoes.mover(p, destino as StatusPedido);
  }


  return (
    <DndContext
      id="quadro-pedidos"
      sensors={sensores}
      collisionDetection={colisao}
      // Rolagem automática só bem perto da borda, para não brigar com a faixa de cancelar.
      autoScroll={{ threshold: { x: 0, y: 0.08 } }}
      measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
      onDragStart={inicio}
      onDragEnd={fim}
      onDragCancel={soltar}
      accessibility={{
        screenReaderInstructions: {
          draggable: "Para mover o pedido, pressione espaço. Use as setas para escolher a etapa e espaço de novo para soltar. Esc cancela.",
        },
      }}
    >
      <div
        className="grid gap-4 md:grid-cols-2 xl:grid-cols-4"
        onClickCapture={(e) => {
          if (recemSolto.current) {
            e.preventDefault();
            e.stopPropagation();
          }
        }}
      >
        {FLUXO.map((status) => (
          <Coluna
            key={status}
            status={status}
            pedidos={pedidos.filter((p) => p.status === status)}
            agora={agora}
            acoes={acoes}
            origem={arrastando?.status ?? null}
          />
        ))}
      </div>
      {/* Portal: a página entra com animação de transform, que prenderia os elementos "fixed" (sobreposição e faixa) dentro dela. */}
      {noNavegador &&
        createPortal(
          <>
            {arrastando && acoes.podeCancelar && <ZonaCancelar bloqueado={arrastando.pago > 0} />}
            {/* Sem animação de volta: a mudança otimista já põe o cartão no destino. */}
            <DragOverlay dropAnimation={null}>
              {arrastando && (
                <div className="rotate-[1.5deg] cursor-grabbing rounded-lg shadow-xl">
                  <CartaoPedido pedido={arrastando} agora={agora} />
                </div>
              )}
            </DragOverlay>
          </>,
          document.body,
        )}
    </DndContext>
  );
}

function Coluna({
  status,
  pedidos,
  agora,
  acoes,
  origem,
}: {
  status: StatusPedido;
  pedidos: PedidoQuadro[];
  agora: number;
  acoes: AcoesPedido;
  origem: StatusPedido | null;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  const alvo = origem !== null && origem !== status;
  const atrasados = pedidos.filter((p) => situacaoEtapa(minutosDesde(p.statusEm, agora), metaEtapa(p.tipo, p.status)) === "atrasado").length;
  return (
    <section
      ref={setNodeRef}
      className={cn(
        "flex min-h-40 min-w-0 flex-col rounded-xl border bg-muted/40 p-2 transition-[background-color,border-color,box-shadow] duration-150",
        alvo && "border-dashed border-primary/40",
        alvo && isOver && "border-solid border-primary bg-primary-soft/60 ring-2 ring-primary/20",
      )}
      aria-label={STATUS_PEDIDO[status].rotulo}
    >
      <header className="flex items-center gap-2 px-2 pt-1 pb-2.5">
        <span className={cn("size-2 rounded-full", tomSolido[STATUS_PEDIDO[status].tom])} />
        <h2 className="text-[13px] font-semibold">{STATUS_PEDIDO[status].rotulo}</h2>
        <span className="text-xs text-muted-foreground tabular-nums">{pedidos.length}</span>
        {atrasados > 0 && (
          <Badge tom="danger" ponto>
            {atrasados} {atrasados === 1 ? "atrasado" : "atrasados"}
          </Badge>
        )}
        <span className="ml-auto text-xs text-muted-foreground tabular-nums">{reais(pedidos.reduce((s, p) => s + p.total, 0))}</span>
      </header>
      <div className="grid grid-cols-1 gap-2">
        {pedidos.map((p) => (
          <CartaoArrastavel key={p.id} pedido={p} agora={agora} acoes={acoes} />
        ))}
        {pedidos.length === 0 && (
          <p className="rounded-lg border border-dashed px-3 py-6 text-center text-xs text-muted-foreground">
            {alvo ? "Solte aqui" : "Nada nesta etapa"}
          </p>
        )}
      </div>
    </section>
  );
}

function ZonaCancelar({ bloqueado }: { bloqueado: boolean }) {
  const { setNodeRef, isOver } = useDroppable({ id: CANCELAR, disabled: bloqueado });
  return (
    <div
      ref={setNodeRef}
      id={ID_ZONA}
      className={cn(
        "fixed inset-x-0 bottom-16 z-40 mx-auto flex w-fit animate-slide-up items-center gap-2 rounded-full border px-5 py-3 text-[13px] font-medium shadow-lg backdrop-blur-md transition-colors",
        bloqueado
          ? "border-border bg-card/90 text-muted-foreground"
          : isOver
            ? "border-danger bg-danger text-white"
            : "border-danger/40 bg-card/90 text-danger",
      )}
    >
      <Trash2 className="size-4" />
      {bloqueado ? "Pedido com pagamento não pode ser cancelado" : isOver ? "Solte para cancelar o pedido" : "Arraste aqui para cancelar"}
    </div>
  );
}

function CartaoArrastavel({ pedido: p, agora, acoes }: { pedido: PedidoQuadro; agora: number; acoes: AcoesPedido }) {
  const semItens = p.itens.length === 0;
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({ id: p.id, disabled: semItens });
  // O teclado (espaço/enter) só inicia o arrasto com o foco no próprio cartão, não nos botões dentro dele.
  const { onKeyDown, ...ponteiro } = listeners ?? {};
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...ponteiro}
      role="group"
      aria-roledescription="pedido arrastável"
      aria-label={`Pedido ${p.numero}, ${p.origem}`}
      onKeyDown={(e) => e.target === e.currentTarget && onKeyDown?.(e)}
      className={cn(
        "min-w-0 animate-card-in rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring",
        !semItens && "cursor-grab touch-manipulation active:cursor-grabbing",
        isDragging && "opacity-35",
      )}
    >
      <CartaoPedido pedido={p} agora={agora} acoes={acoes} />
    </div>
  );
}

export function CartaoPedido({ pedido: p, agora, acoes }: { pedido: PedidoQuadro; agora: number; acoes?: AcoesPedido }) {
  const qtdItens = p.itens.reduce((s, i) => s + i.quantidade, 0);
  // Pedido do cardápio digital ainda não aceito: chama atenção até alguém mandar para a cozinha.
  const aguardando = p.online && p.status === "ABERTO";
  const atrasado = situacaoEtapa(minutosDesde(p.statusEm, agora), metaEtapa(p.tipo, p.status)) === "atrasado";
  const indice = FLUXO.indexOf(p.status);
  const anterior = indice > 0 ? FLUXO[indice - 1] : null;
  const proximo = indice >= 0 && indice < FLUXO.length - 1 ? FLUXO[indice + 1] : null;
  return (
    <article
      className={cn(
        "group relative rounded-lg border bg-card p-3 shadow-xs transition-[box-shadow,border-color,transform] hover:-translate-y-px hover:border-input hover:shadow-md",
        atrasado && "border-danger/40",
        aguardando && "animate-chegou border-primary/50 ring-1 ring-primary/25",
      )}
    >
      {atrasado && <span className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-danger" aria-hidden />}
      {acoes && (
        <Link
          href={`/app/pedidos/${p.id}`}
          draggable={false}
          className="absolute inset-0 z-0 rounded-lg"
          aria-label={`Abrir pedido ${p.numero}`}
        />
      )}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[13px] font-semibold">
            <span className="tabular-nums">#{p.numero}</span>
            <span className="text-muted-foreground">{ICONE_TIPO[p.tipo]}</span>
            <span className="truncate font-medium">{p.origem}</span>
          </p>
          {p.entrega && (
            <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
              {p.online && (
                <Badge tom="primary">
                  {aguardando && <Ping />}
                  {aguardando ? "Novo · online" : "Online"}
                </Badge>
              )}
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
        <div className="flex shrink-0 items-center gap-0.5">
          <TempoEtapa pedido={p} agora={agora} />
          {acoes && <MenuCartao pedido={p} acoes={acoes} anterior={anterior} />}
        </div>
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
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 border-t pt-2.5">
        <div className="min-w-0">
          <p className="text-[13px] font-semibold tabular-nums">{reais(p.total)}</p>
          <p className="text-[11px] text-muted-foreground tabular-nums">
            {p.pago > 0 ? `${reais(p.pago)} pago` : `${qtdItens} ${qtdItens === 1 ? "item" : "itens"}`}
          </p>
        </div>
        {acoes && p.itens.length > 0 && (
          <div className="relative z-10 ml-auto flex shrink-0 items-center gap-1">
            {anterior && (
              <Button
                tamanho="icon-xs"
                variante="ghost"
                aria-label={`Voltar para ${STATUS_PEDIDO[anterior].rotulo}`}
                title={`Voltar para ${STATUS_PEDIDO[anterior].rotulo}`}
                onClick={() => acoes.mover(p, anterior)}
              >
                <ArrowLeft />
              </Button>
            )}
            {proximo && PROXIMO_STATUS[p.status] && (
              <Button tamanho="xs" variante={aguardando ? "primary" : "secondary"} onClick={() => acoes.mover(p, proximo)}>
                {aguardando ? "Aceitar" : PROXIMO_STATUS[p.status]}
                <ArrowRight className="size-3" />
              </Button>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

/** Ponto pulsando: pedido esperando alguém aceitar. */
export function Ping({ className }: { className?: string }) {
  return (
    <span className={cn("relative flex size-1.5", className)} aria-hidden>
      <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-75" />
      <span className="relative inline-flex size-1.5 rounded-full bg-primary" />
    </span>
  );
}

function MenuCartao({ pedido: p, acoes, anterior }: { pedido: PedidoQuadro; acoes: AcoesPedido; anterior: StatusPedido | null }) {
  const copiar = (texto: string, rotulo: string) => navigator.clipboard.writeText(texto).then(() => toast.success(`${rotulo} copiado`));
  const endereco = p.entrega?.endereco ? [p.entrega.endereco, p.entrega.bairro].filter(Boolean).join(" · ") : null;
  return (
    <Menu>
      <MenuTrigger asChild>
        <Button tamanho="icon-xs" variante="ghost" className="relative z-10 -mr-1" aria-label={`Ações do pedido ${p.numero}`}>
          <MoreHorizontal />
        </Button>
      </MenuTrigger>
      <MenuContent className="w-56">
        <MenuItem asChild>
          <Link href={`/app/pedidos/${p.id}`}>
            <ExternalLink /> Abrir comanda
          </Link>
        </MenuItem>
        {p.itens.length > 0 && (
          <MenuItem onSelect={() => window.open(`/impressao/cozinha/${p.id}`, "_blank", "noopener")}>
            <ChefHat /> Imprimir via da cozinha
          </MenuItem>
        )}
        {p.entrega && p.itens.length > 0 && (
          <MenuItem onSelect={() => window.open(`/impressao/entrega/${p.id}`, "_blank", "noopener")}>
            <Bike /> Imprimir via do entregador
          </MenuItem>
        )}
        {endereco && (
          <MenuItem onSelect={() => copiar(endereco, "Endereço")}>
            <Copy /> Copiar endereço
          </MenuItem>
        )}
        {p.entrega?.telefone && (
          <MenuItem onSelect={() => copiar(p.entrega!.telefone!, "Telefone")}>
            <Phone /> Copiar telefone
          </MenuItem>
        )}
        {p.itens.length > 0 && (
          <>
            <MenuSeparator />
            <MenuLabel>Mover para</MenuLabel>
            {FLUXO.filter((s) => s !== p.status).map((s) => (
              <MenuItem key={s} onSelect={() => acoes.mover(p, s)}>
                <span className={cn("ml-1 size-2 rounded-full", tomSolido[STATUS_PEDIDO[s].tom])} />
                {STATUS_PEDIDO[s].rotulo}
                {s === anterior && <span className="ml-auto text-[11px] text-muted-foreground">voltar</span>}
              </MenuItem>
            ))}
          </>
        )}
        {acoes.podeCancelar && p.pago === 0 && (
          <>
            <MenuSeparator />
            <MenuItem tom="danger" onSelect={() => acoes.cancelar(p)}>
              <Trash2 /> Cancelar pedido
            </MenuItem>
          </>
        )}
      </MenuContent>
    </Menu>
  );
}
