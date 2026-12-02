"use client";

import { usePathname } from "next/navigation";
import { ChevronRight, ClipboardPlus, HandCoins, Menu as MenuIcon, PackagePlus, Plus, Search, UserPlus, UtensilsCrossed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ui/controles";
import { Kbd } from "@/components/ui/feedback";
import { Menu, MenuAtalho, MenuContent, MenuItem, MenuLabel, MenuTrigger } from "@/components/ui/menu";
import { ATENDIMENTO, GESTAO, pode } from "@/lib/papeis";
import { NAV, itemAtivo } from "./nav";
import { useRecurso, useShell } from "./shell-context";

export function Header({ aoAbrirMenu }: { aoAbrirMenu: () => void }) {
  const pathname = usePathname();
  const { abrirBusca, abrirAcao, papel } = useShell();
  const financeiro = useRecurso("financeiro").liberado;
  const item = NAV.flatMap((g) => g.itens).find((i) => itemAtivo(i.href, pathname));
  const detalhe = item && pathname !== item.href ? "Detalhes" : null;
  const Icone = item?.icone;

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b bg-background/85 px-3 backdrop-blur-md supports-[backdrop-filter]:bg-background/70 sm:px-5">
      <button
        type="button"
        onClick={aoAbrirMenu}
        className="flex size-9 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground md:hidden"
        aria-label="Abrir menu"
      >
        <MenuIcon className="size-5" />
      </button>

      <nav aria-label="Você está em" className="flex min-w-0 items-center gap-1.5 text-sm">
        {Icone && <Icone className="hidden size-4 text-muted-foreground sm:block" />}
        <span className={detalhe ? "text-muted-foreground" : "font-medium"}>{item?.rotulo ?? "Comanda ERP"}</span>
        {detalhe && (
          <>
            <ChevronRight className="size-3.5 text-muted-foreground/60" />
            <span className="truncate font-medium">{detalhe}</span>
          </>
        )}
      </nav>

      <div className="ml-auto flex items-center gap-1.5">
        <button
          type="button"
          onClick={abrirBusca}
          className="hidden h-8 w-64 items-center gap-2 rounded-md border bg-card px-2.5 text-[13px] text-muted-foreground shadow-xs transition-colors hover:text-foreground lg:flex"
        >
          <Search className="size-4" />
          <span className="flex-1 text-left">Buscar ou executar ação…</span>
          <Kbd>Ctrl K</Kbd>
        </button>
        <button
          type="button"
          onClick={abrirBusca}
          className="flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground lg:hidden"
          aria-label="Buscar"
        >
          <Search className="size-4" />
        </button>

        <ThemeToggle />

        <Menu>
          <MenuTrigger asChild>
            <Button tamanho="sm" className="gap-1">
              <Plus className="size-4" />
              <span className="hidden sm:inline">Novo</span>
            </Button>
          </MenuTrigger>
          <MenuContent className="w-60">
            <MenuLabel>Criar rapidamente</MenuLabel>
            <MenuItem onSelect={() => abrirAcao("pedido")}>
              <ClipboardPlus /> Novo pedido <MenuAtalho>P</MenuAtalho>
            </MenuItem>
            {pode(papel, GESTAO) && financeiro && (
              <MenuItem onSelect={() => abrirAcao("lancamento")}>
                <HandCoins /> Novo lançamento <MenuAtalho>L</MenuAtalho>
              </MenuItem>
            )}
            {pode(papel, GESTAO) && (
              <MenuItem onSelect={() => abrirAcao("produto")}>
                <UtensilsCrossed /> Novo produto
              </MenuItem>
            )}
            {pode(papel, ATENDIMENTO) && (
              <MenuItem onSelect={() => abrirAcao("cliente")}>
                <UserPlus /> Novo cliente
              </MenuItem>
            )}
            {pode(papel, GESTAO) && (
              <MenuItem onSelect={() => abrirAcao("estoque")}>
                <PackagePlus /> Entrada de estoque
              </MenuItem>
            )}
          </MenuContent>
        </Menu>
      </div>
    </header>
  );
}
