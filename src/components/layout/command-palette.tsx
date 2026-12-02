"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import { useTheme } from "next-themes";
import {
  ArrowRight,
  ClipboardList,
  ClipboardPlus,
  CornerDownLeft,
  HandCoins,
  LoaderCircle,
  Lock,
  Moon,
  PackagePlus,
  Search,
  Sun,
  UserPlus,
  UserRound,
  UtensilsCrossed,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Kbd } from "@/components/ui/feedback";
import { reais } from "@/lib/formato";
import { ATENDIMENTO, GESTAO, pode } from "@/lib/papeis";
import { carregarIndiceBusca, type IndiceBusca } from "@/modules/busca/actions";
import { STATUS_PEDIDO } from "@/modules/vendas/regras";
import { itemBloqueado, navPermitida } from "./nav";
import { useShell, type AcaoRapida } from "./shell-context";

const item =
  "flex h-10 cursor-pointer items-center gap-3 rounded-md px-2.5 text-[13px] text-foreground outline-none select-none data-[selected=true]:bg-accent data-[disabled=true]:opacity-50 [&>svg]:size-4 [&>svg]:shrink-0 [&>svg]:text-muted-foreground";
const grupo =
  "[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:pb-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground";

/** Ctrl+K / Cmd+K: navegar, buscar produtos/clientes/pedidos e disparar ações sem tirar a mão do teclado. */
export function CommandPalette({ aberto, aoMudar }: { aberto: boolean; aoMudar: (v: boolean) => void }) {
  const router = useRouter();
  const { papel, recursos, abrirAcao } = useShell();
  const { resolvedTheme, setTheme } = useTheme();
  const [busca, setBusca] = useState("");
  const [indice, setIndice] = useState<IndiceBusca | null>(null);
  const [carregando, iniciar] = useTransition();

  // Cada abertura começa com a busca limpa. Ajustar o estado durante a renderização
  // (em vez de num efeito) evita uma renderização extra.
  const [abertoAntes, setAbertoAntes] = useState(aberto);
  if (aberto !== abertoAntes) {
    setAbertoAntes(aberto);
    if (aberto) setBusca("");
  }

  useEffect(() => {
    if (!aberto) return;
    iniciar(async () => {
      try {
        setIndice(await carregarIndiceBusca());
      } catch {
        /* mantém o índice anterior; a navegação continua funcionando */
      }
    });
  }, [aberto]);

  const executar = (fn: () => void) => {
    aoMudar(false);
    fn();
  };
  const ir = (href: string) => executar(() => router.push(href));
  const acao = (a: AcaoRapida) => executar(() => abrirAcao(a));

  const acoes: { id: AcaoRapida; rotulo: string; icone: React.ReactNode; atalho?: string; chaves: string; permitido: boolean }[] = [
    { id: "pedido", rotulo: "Nova venda / novo pedido", icone: <ClipboardPlus />, atalho: "P", chaves: "venda comanda mesa", permitido: true },
    {
      id: "lancamento",
      rotulo: "Novo lançamento financeiro",
      icone: <HandCoins />,
      atalho: "L",
      chaves: "conta pagar receber despesa",
      permitido: pode(papel, GESTAO) && recursos.includes("financeiro"),
    },
    { id: "produto", rotulo: "Novo produto no cardápio", icone: <UtensilsCrossed />, chaves: "item prato bebida", permitido: pode(papel, GESTAO) },
    { id: "cliente", rotulo: "Novo cliente", icone: <UserPlus />, chaves: "cadastro pessoa", permitido: pode(papel, ATENDIMENTO) },
    { id: "estoque", rotulo: "Registrar entrada de estoque", icone: <PackagePlus />, chaves: "insumo compra estoque", permitido: pode(papel, GESTAO) },
  ];
  const termo = busca.trim();

  return (
    <Command.Dialog
      open={aberto}
      onOpenChange={aoMudar}
      label="Busca global"
      loop
      overlayClassName="fixed inset-0 z-50 bg-zinc-950/40 backdrop-blur-[2px] data-[state=open]:animate-fade-in data-[state=closed]:animate-fade-out dark:bg-black/60"
      contentClassName="fixed inset-x-0 top-[12vh] z-50 mx-auto w-[calc(100%-2rem)] max-w-xl overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-pop data-[state=open]:animate-dialog-in data-[state=closed]:animate-dialog-out"
    >
      <div className="flex items-center gap-2.5 border-b px-4">
        {carregando ? (
          <LoaderCircle className="size-4 shrink-0 animate-spin text-muted-foreground" />
        ) : (
          <Search className="size-4 shrink-0 text-muted-foreground" />
        )}
        <Command.Input
          value={busca}
          onValueChange={setBusca}
          placeholder="Buscar páginas, produtos, clientes, pedidos ou ações…"
          className="h-12 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
        />
        <Kbd>Esc</Kbd>
      </div>

      <Command.List className="max-h-[min(60vh,440px)] scroll-py-2 overflow-y-auto p-2">
        <Command.Empty className="py-10 text-center text-sm text-muted-foreground">
          Nada encontrado para “{termo}”.
        </Command.Empty>

        <Command.Group heading="Ações rápidas" className={grupo}>
          {acoes
            .filter((a) => a.permitido)
            .map((a) => (
              <Command.Item key={a.id} value={`acao ${a.rotulo} ${a.chaves}`} onSelect={() => acao(a.id)} className={item}>
                {a.icone}
                <span className="flex-1">{a.rotulo}</span>
                {a.atalho && <Kbd>{a.atalho}</Kbd>}
              </Command.Item>
            ))}
          <Command.Item
            value="acao alternar tema claro escuro dark mode"
            onSelect={() => executar(() => setTheme(resolvedTheme === "dark" ? "light" : "dark"))}
            className={item}
          >
            {resolvedTheme === "dark" ? <Sun /> : <Moon />}
            <span className="flex-1">Alternar para modo {resolvedTheme === "dark" ? "claro" : "escuro"}</span>
          </Command.Item>
        </Command.Group>

        <Command.Group heading="Ir para" className={grupo}>
          {navPermitida(papel)
            .flatMap((g) => g.itens)
            .map((n) => {
              const Icone = n.icone;
              return (
                <Command.Item key={n.href} value={`ir ${n.rotulo} ${n.descricao}`} onSelect={() => ir(n.href)} className={item}>
                  <Icone />
                  <span>{n.rotulo}</span>
                  <span className="truncate text-xs text-muted-foreground">{n.descricao}</span>
                  {itemBloqueado(n, recursos) && <Lock className="size-3.5! text-muted-foreground/70" aria-label="Fora do seu plano" />}
                  <ArrowRight className="ml-auto opacity-0 [[data-selected=true]_&]:opacity-100" />
                </Command.Item>
              );
            })}
        </Command.Group>

        {indice && indice.pedidos.length > 0 && (
          <Command.Group heading="Pedidos em andamento" className={grupo}>
            {indice.pedidos.slice(0, termo ? 50 : 4).map((p) => (
              <Command.Item
                key={p.id}
                value={`pedido #${p.numero} ${p.origem}`}
                onSelect={() => ir(`/app/pedidos/${p.id}`)}
                className={item}
              >
                <ClipboardList />
                <span className="font-medium tabular-nums">#{p.numero}</span>
                <span className="truncate text-muted-foreground">{p.origem}</span>
                <Badge tom={STATUS_PEDIDO[p.status as keyof typeof STATUS_PEDIDO].tom} className="ml-auto">
                  {STATUS_PEDIDO[p.status as keyof typeof STATUS_PEDIDO].rotulo}
                </Badge>
              </Command.Item>
            ))}
          </Command.Group>
        )}

        {termo && indice && indice.produtos.length > 0 && (
          <Command.Group heading="Produtos" className={grupo}>
            {indice.produtos.map((p) => (
              <Command.Item
                key={p.id}
                value={`produto ${p.nome} ${p.categoria ?? ""}`}
                onSelect={() => ir(`/app/cardapio?produto=${p.id}`)}
                className={item}
              >
                <UtensilsCrossed />
                <span className="truncate">{p.nome}</span>
                {!p.ativo && <Badge>Inativo</Badge>}
                <span className="ml-auto text-xs text-muted-foreground tabular-nums">{reais(p.preco)}</span>
              </Command.Item>
            ))}
          </Command.Group>
        )}

        {termo && indice && indice.clientes.length > 0 && (
          <Command.Group heading="Clientes" className={grupo}>
            {indice.clientes.map((c) => (
              <Command.Item
                key={c.id}
                value={`cliente ${c.nome} ${c.telefone ?? ""}`}
                onSelect={() => ir(`/app/clientes?cliente=${c.id}`)}
                className={item}
              >
                <UserRound />
                <span className="truncate">{c.nome}</span>
                {c.telefone && <span className="ml-auto text-xs text-muted-foreground tabular-nums">{c.telefone}</span>}
              </Command.Item>
            ))}
          </Command.Group>
        )}
      </Command.List>

      <div className="flex items-center gap-4 border-t bg-muted/30 px-4 py-2 text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1">
          <Kbd>↑</Kbd>
          <Kbd>↓</Kbd> navegar
        </span>
        <span className="flex items-center gap-1">
          <Kbd>
            <CornerDownLeft className="size-3" />
          </Kbd>
          abrir
        </span>
        <span className="ml-auto hidden sm:inline">
          Dica: pressione <Kbd>P</Kbd> fora de um campo para um novo pedido
        </span>
      </div>
    </Command.Dialog>
  );
}
