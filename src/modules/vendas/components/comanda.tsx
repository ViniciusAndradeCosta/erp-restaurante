"use client";

import { useMemo, useOptimistic, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { FormaPagamento, StatusPedido, TipoPedido } from "@prisma/client";
import {
  ArrowRight,
  ArrowRightLeft,
  Banknote,
  Ban,
  Bike,
  ChefHat,
  Check,
  CircleCheckBig,
  CreditCard,
  Ellipsis,
  MessageSquarePlus,
  Minus,
  Plus,
  Printer,
  QrCode,
  Receipt,
  Search,
  Ticket,
  Trash2,
  Users,
  UtensilsCrossed,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { useRecurso } from "@/components/layout/shell-context";
import { useConfirmar } from "@/components/providers/providers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Campo } from "@/components/ui/campo";
import { Segmentado } from "@/components/ui/controles";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState, Progresso } from "@/components/ui/feedback";
import { Input, InputDinheiro } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/kpi";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@/components/ui/menu";
import { DURACAO_DESFAZER, formData } from "@/hooks/use-acao";
import { centavosParaTexto, formatarTelefone, hora, reais, tentarCentavos } from "@/lib/formato";
import { cn, contem } from "@/lib/utils";
import { TransferirMesaDialog } from "@/modules/mesas/components/transferir-mesa-dialog";
import {
  adicionarItem,
  alterarQuantidade,
  alternarTaxaServico,
  avancarStatus,
  cancelarPedido,
  definirPessoas,
  pedirConta,
  receberPagamento,
  removerItem,
} from "../actions";
import type { ProdutoVenda } from "../queries";
import { FORMAS, PROXIMO_STATUS, ROTULO_FORMA, STATUS_PEDIDO, divisoesConta, encerrado, valorTaxa } from "../regras";
import { TempoPedido, useAgora } from "./tempo";

export type ItemComanda = {
  id: string;
  produtoId: string;
  nome: string;
  quantidade: number;
  precoUnit: number;
  observacao: string | null;
};

export type PedidoComanda = {
  id: string;
  numero: number;
  tipo: TipoPedido;
  status: StatusPedido;
  origem: string;
  mesa: { numero: number; area: string | null } | null;
  pessoas: number | null;
  taxaServico: number;
  contaPedidaEm: string | null;
  criadoEm: string;
  fechadoEm: string | null;
  atendente: string | null;
  cliente: { id: string; nome: string; telefone: string | null; endereco: string | null } | null;
  /** Delivery: dados de entrega (pedido online ou ao telefone). */
  entrega: {
    online: boolean;
    telefone: string | null;
    endereco: string | null;
    bairro: string | null;
    taxa: number;
    forma: FormaPagamento | null;
    trocoPara: number | null;
    observacao: string | null;
  } | null;
  itens: ItemComanda[];
  pagamentos: { id: string; forma: FormaPagamento; valor: number; criadoEm: string }[];
};

type Op =
  | { tipo: "add"; item: ItemComanda }
  | { tipo: "qtd"; id: string; delta: number }
  | { tipo: "del"; id: string };

const ICONE_FORMA: Record<FormaPagamento, React.ReactNode> = {
  PIX: <QrCode />,
  DINHEIRO: <Banknote />,
  CREDITO: <CreditCard />,
  DEBITO: <CreditCard />,
  VALE_REFEICAO: <Ticket />,
};

const ETAPAS: StatusPedido[] = ["ABERTO", "EM_PREPARO", "PRONTO", "ENTREGUE", "PAGO"];

export function Comanda({
  pedido,
  produtos,
  caixaAberto,
  podeReceber,
  agoraServidor,
  taxaPadrao,
}: {
  pedido: PedidoComanda;
  produtos: ProdutoVenda[];
  caixaAberto: boolean;
  podeReceber: boolean;
  agoraServidor: number;
  /** Taxa de serviço padrão do restaurante (%), usada ao incluir a taxa na comanda. */
  taxaPadrao: number;
}) {
  const router = useRouter();
  const confirmar = useConfirmar();
  const agora = useAgora(agoraServidor);
  const comFicha = useRecurso("ficha_tecnica").liberado;
  const [, iniciar] = useTransition();
  const [avancando, iniciarAvanco] = useTransition();
  const [itens, aplicar] = useOptimistic(pedido.itens, (atual: ItemComanda[], op: Op) => {
    if (op.tipo === "add") {
      // espelha a regra do servidor: item igual sem observação soma na mesma linha
      const igual = op.item.observacao
        ? null
        : atual.find((i) => i.produtoId === op.item.produtoId && i.precoUnit === op.item.precoUnit && !i.observacao);
      return igual
        ? atual.map((i) => (i === igual ? { ...i, quantidade: Math.min(99, i.quantidade + op.item.quantidade) } : i))
        : [...atual, op.item];
    }
    if (op.tipo === "del") return atual.filter((i) => i.id !== op.id);
    return atual.map((i) => (i.id === op.id ? { ...i, quantidade: Math.max(1, i.quantidade + op.delta) } : i));
  });

  const [taxaPct, taxaOtimista] = useOptimistic(pedido.taxaServico);
  const [pessoas, pessoasOtimista] = useOptimistic(pedido.pessoas);
  const [transferir, setTransferir] = useState(false);

  const ehMesa = pedido.tipo === "MESA";
  const voltar = ehMesa ? { href: "/app/mesas", rotulo: "Mesas" } : { href: "/app/pedidos", rotulo: "Pedidos" };
  const editavel = !encerrado(pedido.status);
  const subtotal = itens.reduce((s, i) => s + i.quantidade * i.precoUnit, 0);
  const taxa = valorTaxa(subtotal, taxaPct);
  const taxaEntrega = pedido.entrega?.taxa ?? 0;
  const total = subtotal + taxa + taxaEntrega;
  const mostraTaxa = ehMesa || pedido.taxaServico > 0;
  const pago = pedido.pagamentos.reduce((s, p) => s + p.valor, 0);
  const restante = Math.max(0, total - pago);
  const st = STATUS_PEDIDO[pedido.status];

  function adicionar(p: ProdutoVenda, quantidade = 1, observacao = "") {
    iniciar(async () => {
      aplicar({
        tipo: "add",
        item: { id: `tmp-${crypto.randomUUID()}`, produtoId: p.id, nome: p.nome, quantidade, precoUnit: p.preco, observacao: observacao || null },
      });
      const r = await adicionarItem(formData({ pedidoId: pedido.id, produtoId: p.id, quantidade, observacao }));
      if (r.ok) toast.success(r.mensagem, { duration: 1800 });
      else toast.error(r.erro);
    });
  }

  function mudarQtd(item: ItemComanda, delta: number) {
    if (item.id.startsWith("tmp-")) return;
    iniciar(async () => {
      aplicar({ tipo: "qtd", id: item.id, delta });
      const r = await alterarQuantidade(formData({ itemId: item.id, delta }));
      if (!r.ok) toast.error(r.erro);
    });
  }

  function remover(item: ItemComanda) {
    if (item.id.startsWith("tmp-")) return;
    iniciar(async () => {
      aplicar({ tipo: "del", id: item.id });
      const r = await removerItem(formData({ itemId: item.id }));
      if (!r.ok) return void toast.error(r.erro);
      toast.success(r.mensagem, {
        duration: DURACAO_DESFAZER,
        action: {
          label: "Desfazer",
          onClick: () =>
            void adicionarItem(
              formData({ pedidoId: pedido.id, produtoId: item.produtoId, quantidade: item.quantidade, observacao: item.observacao ?? "" }),
            ).then((d) => (d.ok ? toast.info("Item restaurado") : toast.error(d.erro))),
        },
      });
    });
  }

  function alternarTaxa() {
    iniciar(async () => {
      taxaOtimista(taxaPct ? 0 : taxaPadrao || 10);
      const r = await alternarTaxaServico(formData({ pedidoId: pedido.id }));
      if (r.ok) toast.success(r.mensagem, { duration: 1800 });
      else toast.error(r.erro);
    });
  }

  function mudarPessoas(n: number) {
    const novo = Math.min(99, Math.max(1, n));
    iniciar(async () => {
      pessoasOtimista(novo);
      const r = await definirPessoas(formData({ pedidoId: pedido.id, pessoas: novo }));
      if (!r.ok) toast.error(r.erro);
    });
  }

  function marcarConta() {
    iniciar(async () => {
      const r = await pedirConta(formData({ pedidoId: pedido.id }));
      if (r.ok) toast.success(`Mesa ${pedido.mesa?.numero ?? ""} marcada: pediu a conta`, { duration: 2500 });
      else toast.error(r.erro);
    });
  }

  function imprimir() {
    // Abre já no clique (sem esperar o servidor) para o navegador não bloquear a janela.
    window.open(`/impressao/conta/${pedido.id}`, "_blank", "noopener");
    if (ehMesa && editavel && !pedido.contaPedidaEm) {
      iniciar(async () => {
        const r = await pedirConta(formData({ pedidoId: pedido.id }));
        if (!r.ok) toast.error(r.erro);
      });
    }
  }

  function avancar() {
    iniciarAvanco(async () => {
      const r = await avancarStatus(formData({ pedidoId: pedido.id }));
      if (r.ok) toast.success(r.mensagem);
      else toast.error(r.erro);
    });
  }

  async function cancelar() {
    const ok = await confirmar({
      titulo: `Cancelar o pedido #${pedido.numero}?`,
      descricao: "O pedido sai do quadro e fica registrado como cancelado. Essa ação não pode ser desfeita.",
      confirmar: "Cancelar pedido",
      cancelar: "Voltar",
      perigo: true,
    });
    if (!ok) return;
    const r = await cancelarPedido(formData({ pedidoId: pedido.id }));
    if (!r.ok) return void toast.error(r.erro);
    toast.success(r.mensagem);
    router.push(voltar.href);
  }

  return (
    <div className="animate-enter">
      <PageHeader
        voltar={voltar}
        titulo={
          <span className="flex flex-wrap items-center gap-2.5">
            {ehMesa && pedido.mesa ? (
              <span>
                Mesa <span className="tabular-nums">{pedido.mesa.numero}</span>
              </span>
            ) : (
              <span>
                Pedido <span className="tabular-nums">#{pedido.numero}</span>
              </span>
            )}
            <Badge tom={st.tom} ponto className="text-xs">
              {st.rotulo}
            </Badge>
            {editavel && pedido.contaPedidaEm && (
              <Badge tom="warning" className="text-xs">
                <Receipt className="size-3" /> Pediu a conta
              </Badge>
            )}
          </span>
        }
        descricao={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-medium text-foreground">
              {ehMesa ? `Comanda #${pedido.numero}${pedido.mesa?.area ? ` · ${pedido.mesa.area}` : ""}` : pedido.origem}
            </span>
            · aberto às {hora(new Date(pedido.criadoEm))}
            {pedido.atendente && <> por {pedido.atendente}</>}
            {editavel && <TempoPedido desde={pedido.criadoEm} agora={agora} />}
          </span>
        }
        acoes={
          pedido.status !== "CANCELADO" && (
            <>
              {itens.length > 0 && (
                <Button variante="secondary" onClick={imprimir}>
                  <Printer /> {editavel ? "Imprimir conta" : "Imprimir"}
                </Button>
              )}
              {editavel && PROXIMO_STATUS[pedido.status] && (
                <Button onClick={avancar} carregando={avancando} disabled={itens.length === 0}>
                  {PROXIMO_STATUS[pedido.status]} <ArrowRight />
                </Button>
              )}
              {editavel && (itens.length > 0 || ehMesa || (podeReceber && pago === 0)) && (
                <Menu>
                  <MenuTrigger asChild>
                    <Button variante="secondary" tamanho="icon" aria-label="Mais ações">
                      <Ellipsis />
                    </Button>
                  </MenuTrigger>
                  <MenuContent>
                    {itens.length > 0 && (
                      <>
                        <MenuItem onSelect={() => window.open(`/impressao/cozinha/${pedido.id}`, "_blank", "noopener")}>
                          <ChefHat /> Imprimir via da cozinha
                        </MenuItem>
                        {pedido.entrega && (
                          <MenuItem onSelect={() => window.open(`/impressao/entrega/${pedido.id}`, "_blank", "noopener")}>
                            <Bike /> Imprimir via do entregador
                          </MenuItem>
                        )}
                        {(ehMesa || (podeReceber && pago === 0)) && <MenuSeparator />}
                      </>
                    )}
                    {ehMesa && (
                      <MenuItem onSelect={() => setTransferir(true)}>
                        <ArrowRightLeft /> Transferir ou juntar mesa
                      </MenuItem>
                    )}
                    {ehMesa && !pedido.contaPedidaEm && itens.length > 0 && (
                      <MenuItem onSelect={marcarConta}>
                        <Receipt /> Marcar que pediu a conta
                      </MenuItem>
                    )}
                    {ehMesa && podeReceber && pago === 0 && <MenuSeparator />}
                    {podeReceber && pago === 0 && (
                      <MenuItem tom="danger" onSelect={cancelar}>
                        <Ban /> Cancelar pedido
                      </MenuItem>
                    )}
                  </MenuContent>
                </Menu>
              )}
            </>
          )
        }
      />

      <Etapas status={pedido.status} />

      <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="min-w-0">
          {editavel ? (
            <SeletorProdutos produtos={produtos} itens={itens} aoAdicionar={adicionar} />
          ) : (
            <Card className="p-6">
              {pedido.status === "PAGO" ? (
                <EmptyState
                  compacto
                  icone={<CircleCheckBig />}
                  titulo="Pedido pago e fechado"
                  descricao={
                    pedido.fechadoEm
                      ? `Fechado às ${hora(new Date(pedido.fechadoEm))}.${comFicha ? " A baixa de estoque pela ficha técnica já foi feita." : ""}`
                      : undefined
                  }
                >
                  <Button asChild variante="secondary">
                    <Link href={voltar.href}>{ehMesa ? "Voltar às mesas" : "Voltar ao quadro"}</Link>
                  </Button>
                </EmptyState>
              ) : (
                <EmptyState compacto icone={<Ban />} titulo="Pedido cancelado" descricao="Pedidos cancelados ficam no histórico para conferência." />
              )}
            </Card>
          )}
          {pedido.entrega && <CartaoEntrega entrega={pedido.entrega} nome={pedido.cliente?.nome ?? null} />}
          {pedido.cliente && !pedido.entrega && (
            <Card className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-1 p-4 text-[13px]">
              <span className="font-medium">{pedido.cliente.nome}</span>
              {pedido.cliente.telefone && <span className="text-muted-foreground tabular-nums">{pedido.cliente.telefone}</span>}
              {pedido.cliente.endereco && <span className="text-muted-foreground">{pedido.cliente.endereco}</span>}
              <Link href={`/app/clientes?cliente=${pedido.cliente.id}`} className="ml-auto text-xs font-medium text-primary hover:underline">
                Ver cliente
              </Link>
            </Card>
          )}
        </div>

        <div className="grid content-start gap-4">
          <Card>
            <CardHeader
              titulo="Comanda"
              descricao={`${itens.reduce((s, i) => s + i.quantidade, 0)} itens`}
              acao={
                ehMesa &&
                editavel && (
                  <div className="flex items-center gap-0.5 rounded-lg border p-0.5" role="group" aria-label="Pessoas na mesa">
                    <Users className="mx-1 size-3.5 text-muted-foreground" aria-hidden />
                    <button
                      type="button"
                      onClick={() => mudarPessoas((pessoas ?? 1) - 1)}
                      disabled={!pessoas || pessoas <= 1}
                      className="flex size-6 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-30"
                      aria-label="Menos uma pessoa"
                    >
                      <Minus className="size-3.5" />
                    </button>
                    <span className="min-w-6 text-center text-[13px] font-semibold tabular-nums" aria-live="polite">
                      {pessoas ?? "–"}
                      <span className="sr-only"> pessoas</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => mudarPessoas((pessoas ?? 0) + 1)}
                      className="flex size-6 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
                      aria-label="Mais uma pessoa"
                    >
                      <Plus className="size-3.5" />
                    </button>
                  </div>
                )
              }
            />
            {itens.length === 0 ? (
              <EmptyState compacto icone={<UtensilsCrossed />} titulo="Comanda vazia" descricao="Toque em um produto ao lado para adicionar." />
            ) : (
              <ul className="divide-y border-y">
                {itens.map((i) => (
                  <li key={i.id} className={cn("flex items-start gap-3 px-5 py-3", i.id.startsWith("tmp-") && "opacity-60")}>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-medium">{i.nome}</p>
                      {i.observacao && <p className="text-xs text-warning-soft-foreground">{i.observacao}</p>}
                      <p className="text-xs text-muted-foreground tabular-nums">{reais(i.precoUnit)} un.</p>
                    </div>
                    {editavel ? (
                      <div className="flex items-center gap-0.5 rounded-lg border p-0.5">
                        <button
                          type="button"
                          onClick={() => mudarQtd(i, -1)}
                          disabled={i.quantidade <= 1}
                          className="flex size-6 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-30"
                          aria-label={`Diminuir ${i.nome}`}
                        >
                          <Minus className="size-3.5" />
                        </button>
                        <span className="w-6 text-center text-[13px] font-semibold tabular-nums">{i.quantidade}</span>
                        <button
                          type="button"
                          onClick={() => mudarQtd(i, 1)}
                          className="flex size-6 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
                          aria-label={`Aumentar ${i.nome}`}
                        >
                          <Plus className="size-3.5" />
                        </button>
                      </div>
                    ) : (
                      <span className="text-[13px] text-muted-foreground tabular-nums">{i.quantidade}×</span>
                    )}
                    <span className="w-20 text-right text-[13px] font-medium tabular-nums">{reais(i.quantidade * i.precoUnit)}</span>
                    {editavel && (
                      <button
                        type="button"
                        onClick={() => remover(i)}
                        className="flex size-6 items-center justify-center rounded-md text-muted-foreground hover:bg-danger-soft hover:text-danger"
                        aria-label={`Remover ${i.nome}`}
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <div className="grid gap-1 px-5 py-3.5">
              {mostraTaxa && (
                <>
                  <p className="flex items-center justify-between text-[13px] text-muted-foreground">
                    <span>Subtotal</span>
                    <span className="tabular-nums">{reais(subtotal)}</span>
                  </p>
                  <p className="flex items-center justify-between gap-2 text-[13px] text-muted-foreground">
                    <span className="flex items-center gap-2">
                      Taxa de serviço{taxaPct ? ` (${taxaPct}%)` : ""}
                      {editavel && (
                        <button type="button" onClick={alternarTaxa} className="text-xs font-medium text-primary hover:underline">
                          {taxaPct ? "Retirar" : `Incluir ${taxaPadrao || 10}%`}
                        </button>
                      )}
                    </span>
                    <span className="tabular-nums">{taxaPct ? reais(taxa) : "–"}</span>
                  </p>
                </>
              )}
              {taxaEntrega > 0 && (
                <>
                  {!mostraTaxa && (
                    <p className="flex items-center justify-between text-[13px] text-muted-foreground">
                      <span>Subtotal</span>
                      <span className="tabular-nums">{reais(subtotal)}</span>
                    </p>
                  )}
                  <p className="flex items-center justify-between text-[13px] text-muted-foreground">
                    <span>Taxa de entrega</span>
                    <span className="tabular-nums">{reais(taxaEntrega)}</span>
                  </p>
                </>
              )}
              <p className={cn("flex items-center justify-between", (mostraTaxa || taxaEntrega > 0) && "pt-1")}>
                <span className="text-sm font-medium">Total</span>
                <span className="text-lg font-semibold tabular-nums">{reais(total)}</span>
              </p>
              {pessoas && pessoas >= 2 && total > 0 ? (
                <p className="text-right text-xs text-muted-foreground tabular-nums">
                  {reais(Math.ceil(total / pessoas))} por pessoa ({pessoas})
                </p>
              ) : null}
            </div>
          </Card>

          <PainelPagamento
            pedidoId={pedido.id}
            editavel={editavel}
            total={total}
            pago={pago}
            restante={restante}
            pagamentos={pedido.pagamentos}
            caixaAberto={caixaAberto}
            podeReceber={podeReceber}
            divisoes={divisoesConta(pessoas)}
            pessoas={pessoas}
          />
        </div>
      </div>

      {ehMesa && editavel && (
        <TransferirMesaDialog
          aberto={transferir}
          aoMudar={setTransferir}
          pedidoId={pedido.id}
          mesaAtual={pedido.mesa?.numero ?? null}
        />
      )}
    </div>
  );
}

function Etapas({ status }: { status: StatusPedido }) {
  if (status === "CANCELADO") return null;
  const atual = ETAPAS.indexOf(status);
  return (
    <ol className="flex items-center gap-2 overflow-x-auto pb-1" aria-label="Etapas do pedido">
      {ETAPAS.map((e, i) => {
        const feito = i < atual;
        const ativo = i === atual;
        return (
          <li key={e} className="flex shrink-0 items-center gap-2">
            <span
              className={cn(
                "flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium",
                ativo && "border-primary/30 bg-primary-soft text-primary-soft-foreground",
                feito && "text-foreground",
                !ativo && !feito && "text-muted-foreground",
              )}
              aria-current={ativo ? "step" : undefined}
            >
              {feito ? (
                <Check className="size-3 text-success" strokeWidth={3} />
              ) : (
                <span className={cn("size-1.5 rounded-full", ativo ? "bg-primary" : "bg-border")} />
              )}
              {STATUS_PEDIDO[e].rotulo}
            </span>
            {i < ETAPAS.length - 1 && <span className={cn("h-px w-6", i < atual ? "bg-success/50" : "bg-border")} />}
          </li>
        );
      })}
    </ol>
  );
}

function SeletorProdutos({
  produtos,
  itens,
  aoAdicionar,
}: {
  produtos: ProdutoVenda[];
  itens: ItemComanda[];
  aoAdicionar: (p: ProdutoVenda, quantidade?: number, observacao?: string) => void;
}) {
  const [busca, setBusca] = useState("");
  const [categoria, setCategoria] = useState("todas");
  const [comObs, setComObs] = useState<ProdutoVenda | null>(null);
  const categorias = useMemo(() => [...new Map(produtos.map((p) => [p.categoria, p.categoria])).keys()], [produtos]);
  const filtrados = produtos.filter((p) => (categoria === "todas" || p.categoria === categoria) && contem(p.nome, busca));
  const naComanda = (id: string) => itens.filter((i) => i.produtoId === id).reduce((s, i) => s + i.quantidade, 0);

  return (
    <Card>
      <CardHeader titulo="Adicionar itens" descricao="Toque para adicionar 1 unidade · use o balão para observações" />
      <div className="grid gap-3 px-5 pb-5">
        <Input
          icone={<Search />}
          placeholder="Buscar no cardápio… (Enter adiciona o primeiro)"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && filtrados[0]) {
              e.preventDefault();
              aoAdicionar(filtrados[0]);
              setBusca("");
            }
          }}
          aria-label="Buscar produto"
        />
        {categorias.length > 1 && (
          <Segmentado
            tamanho="sm"
            rotulo="Categoria"
            valor={categoria}
            aoMudar={setCategoria}
            className="max-w-full"
            opcoes={[{ valor: "todas", rotulo: "Todas" }, ...categorias.map((c) => ({ valor: c, rotulo: c }))]}
          />
        )}
        {produtos.length === 0 ? (
          <EmptyState compacto icone={<UtensilsCrossed />} titulo="Nenhum produto ativo" descricao="Cadastre produtos no cardápio para vendê-los.">
            <Button asChild variante="secondary" tamanho="sm">
              <Link href="/app/cardapio">Ir para o cardápio</Link>
            </Button>
          </EmptyState>
        ) : filtrados.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Nenhum produto encontrado para “{busca}”.</p>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
            {filtrados.map((p) => {
              const qtd = naComanda(p.id);
              return (
                <div key={p.id} className="group relative">
                  <button
                    type="button"
                    onClick={() => aoAdicionar(p)}
                    className={cn(
                      "flex h-full min-h-[84px] w-full flex-col items-start rounded-lg border bg-card p-3 text-left transition-all outline-none",
                      "hover:border-primary/40 hover:shadow-sm focus-visible:ring-2 focus-visible:ring-ring/50 active:scale-[0.98]",
                      qtd > 0 && "border-primary/40 bg-primary-soft/40",
                    )}
                  >
                    <span className="line-clamp-2 pr-6 text-[13px] leading-snug font-medium">{p.nome}</span>
                    <span className="mt-auto pt-2 text-[13px] font-semibold text-primary tabular-nums">{reais(p.preco)}</span>
                  </button>
                  {qtd > 0 && (
                    <span className="pointer-events-none absolute right-2 bottom-2.5 rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground tabular-nums">
                      {qtd}×
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setComObs(p)}
                    className="absolute top-1.5 right-1.5 flex size-6 items-center justify-center rounded-md text-muted-foreground opacity-70 transition hover:bg-accent hover:text-foreground group-hover:opacity-100"
                    aria-label={`Adicionar ${p.nome} com observação`}
                  >
                    <MessageSquarePlus className="size-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
      <DialogObservacao
        produto={comObs}
        aoFechar={() => setComObs(null)}
        aoConfirmar={(q, obs) => {
          if (comObs) aoAdicionar(comObs, q, obs);
          setComObs(null);
        }}
      />
    </Card>
  );
}

const SUGESTOES = ["Sem cebola", "Bem passado", "Ao ponto", "Sem gelo", "Para viagem", "Molho à parte"];

function DialogObservacao({
  produto,
  aoFechar,
  aoConfirmar,
}: {
  produto: ProdutoVenda | null;
  aoFechar: () => void;
  aoConfirmar: (quantidade: number, observacao: string) => void;
}) {
  const [quantidade, setQuantidade] = useState(1);
  const [obs, setObs] = useState("");
  const ref = useRef<HTMLInputElement>(null);
  return (
    <Dialog
      open={Boolean(produto)}
      onOpenChange={(v) => {
        if (!v) {
          aoFechar();
          setQuantidade(1);
          setObs("");
        }
      }}
    >
      <DialogContent
        className="max-w-sm"
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          ref.current?.focus();
        }}
      >
        <DialogHeader>
          <DialogTitle>{produto?.nome}</DialogTitle>
          <DialogDescription>{produto && reais(produto.preco)} por unidade</DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            aoConfirmar(quantidade, obs.trim());
            setQuantidade(1);
            setObs("");
          }}
          className="grid gap-4"
        >
          <Campo rotulo="Quantidade">
            <div className="flex w-fit items-center gap-1 rounded-lg border p-1">
              <Button type="button" variante="ghost" tamanho="icon-sm" onClick={() => setQuantidade((q) => Math.max(1, q - 1))} aria-label="Diminuir">
                <Minus />
              </Button>
              <span className="w-8 text-center font-semibold tabular-nums">{quantidade}</span>
              <Button type="button" variante="ghost" tamanho="icon-sm" onClick={() => setQuantidade((q) => Math.min(99, q + 1))} aria-label="Aumentar">
                <Plus />
              </Button>
            </div>
          </Campo>
          <Campo rotulo="Observação" htmlFor="obs">
            <Input ref={ref} id="obs" value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Ex.: sem cebola" maxLength={120} />
            <div className="flex flex-wrap gap-1.5">
              {SUGESTOES.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setObs((o) => (o ? `${o}, ${s.toLowerCase()}` : s))}
                  className="rounded-full border px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
                >
                  {s}
                </button>
              ))}
            </div>
          </Campo>
          <DialogFooter className="mt-0">
            <Button type="submit" className="w-full">
              Adicionar {quantidade}× · {produto && reais(produto.preco * quantidade)}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function PainelPagamento({
  pedidoId,
  editavel,
  total,
  pago,
  restante,
  pagamentos,
  caixaAberto,
  podeReceber,
  divisoes,
  pessoas,
}: {
  pedidoId: string;
  editavel: boolean;
  total: number;
  pago: number;
  restante: number;
  pagamentos: PedidoComanda["pagamentos"];
  caixaAberto: boolean;
  podeReceber: boolean;
  divisoes: number[];
  pessoas: number | null;
}) {
  const [forma, setForma] = useState<FormaPagamento>("PIX");
  const [valor, setValor] = useState("");
  const [pendente, iniciar] = useTransition();
  const digitado = valor ? tentarCentavos(valor) : restante;
  const troco = forma === "DINHEIRO" && digitado !== null && digitado > restante ? digitado - restante : 0;
  const aReceber = digitado === null ? 0 : Math.min(digitado, restante);

  function receber(e: React.FormEvent) {
    e.preventDefault();
    iniciar(async () => {
      const r = await receberPagamento(formData({ pedidoId, forma, valor }));
      if (!r.ok) return void toast.error(r.erro);
      toast.success(r.mensagem, troco ? { description: `Troco: ${reais(troco)}` } : undefined);
      setValor("");
    });
  }

  return (
    <Card>
      <CardHeader icone={<Wallet />} titulo="Pagamento" />
      <div className="px-5 pb-5">
        <div className="grid grid-cols-3 gap-2 text-center">
          <Valor rotulo="Total" valor={reais(total)} />
          <Valor rotulo="Pago" valor={reais(pago)} />
          <Valor rotulo="Restante" valor={reais(restante)} destaque={restante > 0} />
        </div>
        <Progresso className="mt-3" valor={pago} max={total || 1} tom={restante === 0 && total > 0 ? "success" : "primary"} rotulo="Valor pago" />

        {pagamentos.length > 0 && (
          <ul className="mt-4 grid gap-1.5 text-[13px]">
            {pagamentos.map((p) => (
              <li key={p.id} className="flex items-center gap-2">
                <span className="text-muted-foreground [&_svg]:size-3.5">{ICONE_FORMA[p.forma]}</span>
                <span>{ROTULO_FORMA[p.forma]}</span>
                <span className="text-xs text-muted-foreground tabular-nums">{hora(new Date(p.criadoEm))}</span>
                <span className="ml-auto font-medium tabular-nums">{reais(p.valor)}</span>
              </li>
            ))}
          </ul>
        )}

        {editavel && total > 0 && restante > 0 && (
          <div className="mt-5 border-t pt-4">
            {!podeReceber ? (
              <p className="text-[13px] text-muted-foreground">Somente caixa, gerente ou dono podem receber pagamentos.</p>
            ) : !caixaAberto ? (
              <div className="rounded-lg border border-warning/30 bg-warning-soft p-3 text-[13px] text-warning-soft-foreground">
                <p className="font-medium">Caixa fechado</p>
                <p className="mt-0.5 text-xs">Abra o caixa para receber pagamentos.</p>
                <Button asChild tamanho="sm" variante="secondary" className="mt-2.5">
                  <Link href="/app/caixa">Abrir caixa</Link>
                </Button>
              </div>
            ) : (
              <form onSubmit={receber} className="grid gap-3">
                <div className="grid grid-cols-5 gap-1.5" role="radiogroup" aria-label="Forma de pagamento">
                  {FORMAS.map(([f, rotulo]) => (
                    <button
                      key={f}
                      type="button"
                      role="radio"
                      aria-checked={forma === f}
                      onClick={() => setForma(f)}
                      className={cn(
                        "flex flex-col items-center gap-1 rounded-lg border px-1 py-2 text-[11px] font-medium transition-all [&_svg]:size-4",
                        forma === f
                          ? "border-primary bg-primary-soft text-primary-soft-foreground ring-1 ring-primary"
                          : "text-muted-foreground hover:border-input hover:text-foreground",
                      )}
                    >
                      {ICONE_FORMA[f]}
                      <span className="truncate">{rotulo === "Vale-refeição" ? "VR" : rotulo}</span>
                    </button>
                  ))}
                </div>
                <Campo
                  rotulo="Valor"
                  htmlFor="valor-pagamento"
                  acao={
                    <span className="flex gap-1">
                      {divisoes.map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setValor(centavosParaTexto(Math.ceil(restante / n)))}
                          className={cn(
                            "rounded-md border px-1.5 py-0.5 text-[11px] text-muted-foreground hover:text-foreground",
                            n === pessoas && "border-primary/40 text-primary-soft-foreground",
                          )}
                          title={n === pessoas ? `Dividir o restante pelas ${n} pessoas da mesa` : `Dividir o restante por ${n}`}
                        >
                          ÷{n}
                        </button>
                      ))}
                    </span>
                  }
                  dica={troco ? undefined : "Deixe em branco para receber o restante."}
                  erro={valor && digitado === null ? "Valor inválido" : undefined}
                >
                  <InputDinheiro
                    id="valor-pagamento"
                    value={valor}
                    onChange={(e) => setValor(e.target.value)}
                    placeholder={centavosParaTexto(restante)}
                    invalido={Boolean(valor && digitado === null)}
                  />
                </Campo>
                {troco > 0 && (
                  <p className="flex items-center justify-between rounded-lg bg-success-soft px-3 py-2 text-[13px] text-success-soft-foreground">
                    Troco para o cliente <strong className="tabular-nums">{reais(troco)}</strong>
                  </p>
                )}
                <Button type="submit" tamanho="lg" carregando={pendente} disabled={aReceber <= 0}>
                  Receber {reais(aReceber)}
                </Button>
              </form>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}

function Valor({ rotulo, valor, destaque }: { rotulo: string; valor: string; destaque?: boolean }) {
  return (
    <div className={cn("rounded-lg px-2 py-2", destaque ? "bg-primary-soft" : "bg-muted/60")}>
      <p className="text-[11px] text-muted-foreground">{rotulo}</p>
      <p className={cn("text-sm font-semibold tabular-nums", destaque && "text-primary-soft-foreground")}>{valor}</p>
    </div>
  );
}

/** Endereço, contato e pagamento combinado do delivery, com atalhos de copiar e chamar no WhatsApp. */
function CartaoEntrega({ entrega: e, nome }: { entrega: NonNullable<PedidoComanda["entrega"]>; nome: string | null }) {
  const endereco = [e.endereco, e.bairro].filter(Boolean).join(" · ");
  const tel = e.telefone?.replace(/\D/g, "") ?? "";
  const copiar = (t: string, msg: string) => void navigator.clipboard.writeText(t).then(() => toast.success(msg));
  return (
    <Card className="mt-4 grid gap-2 p-4 text-[13px]">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold">{nome ?? "Cliente"}</span>
        {e.online && <Badge tom="primary">Pedido online</Badge>}
        {e.forma && (
          <Badge tom="neutral">
            {ROTULO_FORMA[e.forma]} na entrega{e.trocoPara ? ` · troco p/ ${reais(e.trocoPara)}` : ""}
          </Badge>
        )}
      </div>
      {endereco && (
        <p className="flex items-start justify-between gap-2">
          <span>{endereco}</span>
          <button type="button" className="shrink-0 text-xs font-medium text-primary hover:underline" onClick={() => copiar(endereco, "Endereço copiado")}>
            Copiar
          </button>
        </p>
      )}
      {tel && (
        <p className="flex flex-wrap items-center gap-3 text-muted-foreground">
          <span className="tabular-nums">{formatarTelefone(tel)}</span>
          <button type="button" className="text-xs font-medium text-primary hover:underline" onClick={() => copiar(tel, "Telefone copiado")}>
            Copiar
          </button>
          <a href={`https://wa.me/55${tel}`} target="_blank" rel="noopener noreferrer" className="text-xs font-medium text-primary hover:underline">
            WhatsApp
          </a>
        </p>
      )}
      {e.observacao && <p className="rounded-md bg-warning-soft px-2.5 py-1.5 text-warning-soft-foreground">Obs.: {e.observacao}</p>}
    </Card>
  );
}

