"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Papel } from "@prisma/client";
import { ChevronsUpDown, Crown, Lock, LogOut, Moon, PanelLeftClose, PanelLeftOpen, Search, Settings, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { LogoMarca } from "@/components/brand/logo";
import { Contador } from "@/components/ui/badge";
import { Avatar, Kbd, Progresso } from "@/components/ui/feedback";
import { Dica, Menu, MenuContent, MenuItem, MenuLabel, MenuSeparator, MenuTrigger } from "@/components/ui/menu";
import { ROTULO_PAPEL } from "@/lib/papeis";
import { cn } from "@/lib/utils";
import type { RecursoBloqueavel } from "@/modules/planos/recursos";
import { itemAtivo, itemBloqueado, navPermitida, type Contadores } from "./nav";

export type DadosShell = {
  usuario: { nome: string; papel: Papel };
  restaurante: { nome: string; plano: string; demo: boolean };
  /** Recursos liberados pelo plano e, para os bloqueados, o plano que os libera. */
  recursos: string[];
  upgrade: Partial<Record<RecursoBloqueavel, string>>;
  trial: { diasRestantes: number; totalDias: number } | null;
  contadores: Contadores;
};

export function Sidebar({
  dados,
  recolhida,
  aoRecolher,
  aoBuscar,
  mobile,
  aoNavegar,
}: {
  dados: DadosShell;
  recolhida: boolean;
  aoRecolher?: () => void;
  aoBuscar: () => void;
  mobile?: boolean;
  aoNavegar?: () => void;
}) {
  const pathname = usePathname();
  const grupos = navPermitida(dados.usuario.papel);
  const r = recolhida && !mobile;

  return (
    <div className="flex h-full flex-col">
      {/* Restaurante */}
      <div className={cn("flex h-14 shrink-0 items-center gap-2.5", r ? "justify-center px-2" : "px-3.5")}>
        <LogoMarca className="size-7" />
        {!r && (
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-[13px] font-semibold">{dados.restaurante.nome}</p>
            <p className="truncate text-[11px] text-muted-foreground">
              {dados.restaurante.demo ? "Demonstração" : `Plano ${dados.restaurante.plano}`}
            </p>
          </div>
        )}
      </div>

      {/* Busca global */}
      <div className={cn("pb-2", r ? "px-2" : "px-3")}>
        <Dica texto="Buscar (Ctrl K)" lado="right" desativada={!r}>
          <button
            type="button"
            onClick={aoBuscar}
            className={cn(
              "flex h-8 w-full items-center gap-2 rounded-md border bg-card text-[13px] text-muted-foreground shadow-xs transition-colors hover:text-foreground",
              r ? "justify-center px-0" : "px-2.5",
            )}
            aria-label="Buscar ou executar ação"
          >
            <Search className="size-4 shrink-0" />
            {!r && (
              <>
                <span className="flex-1 text-left">Buscar…</span>
                <Kbd>Ctrl K</Kbd>
              </>
            )}
          </button>
        </Dica>
      </div>

      {/* Navegação */}
      <nav className="flex-1 overflow-y-auto px-2 py-1" aria-label="Módulos">
        {grupos.map((g) => (
          <div key={g.grupo} className="mb-4">
            {!r ? (
              <p className="mb-1 px-2 text-[11px] font-medium tracking-wide text-muted-foreground/80 uppercase">{g.grupo}</p>
            ) : (
              <div className="mx-auto mb-2 h-px w-6 bg-border" />
            )}
            <ul className="grid gap-0.5">
              {g.itens.map((item) => {
                const ativo = itemAtivo(item.href, pathname);
                const bloqueado = itemBloqueado(item, dados.recursos);
                const cont = bloqueado ? null : item.contador?.(dados.contadores);
                const Icone = item.icone;
                const planoUpgrade = item.recurso && dados.upgrade[item.recurso];
                const dica = bloqueado ? `${item.rotulo}: disponível ${planoUpgrade ? `no plano ${planoUpgrade}` : "em outro plano"}` : item.rotulo;
                return (
                  <li key={item.href}>
                    <Dica texto={dica} lado="right" desativada={!r && !bloqueado}>
                      <Link
                        href={item.href}
                        onClick={aoNavegar}
                        aria-current={ativo ? "page" : undefined}
                        className={cn(
                          "group relative flex h-8 items-center gap-2.5 rounded-md text-[13px] font-medium transition-colors outline-none",
                          "focus-visible:ring-2 focus-visible:ring-ring/50",
                          r ? "justify-center px-0" : "px-2",
                          ativo
                            ? "bg-card text-foreground shadow-xs ring-1 ring-border dark:bg-accent"
                            : "text-muted-foreground hover:bg-accent hover:text-foreground",
                        )}
                      >
                        {ativo && (
                          <span className="absolute top-1.5 bottom-1.5 -left-2 w-[3px] rounded-r-full bg-primary" aria-hidden />
                        )}
                        <Icone className={cn("size-4 shrink-0", ativo && "text-primary")} />
                        {!r && <span className="flex-1 truncate">{item.rotulo}</span>}
                        {!r && bloqueado && <Lock className="size-3.5 shrink-0 text-muted-foreground/70" aria-label="Fora do seu plano" />}
                        {!r && cont && <Contador valor={cont.valor} tom={cont.tom} />}
                        {r && cont && (
                          <span
                            className={cn(
                              "absolute top-1 right-1.5 size-1.5 rounded-full",
                              cont.tom === "danger" ? "bg-danger" : cont.tom === "warning" ? "bg-warning" : "bg-primary",
                            )}
                          />
                        )}
                        {!r && item.href === "/app/caixa" && dados.contadores.caixaAberto && (
                          <span className="flex items-center gap-1 text-[11px] font-normal text-success">
                            <span className="size-1.5 rounded-full bg-success" /> aberto
                          </span>
                        )}
                      </Link>
                    </Dica>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Teste grátis */}
      {dados.trial && !r && (
        <div className="mx-3 mb-3 rounded-lg border bg-card p-3 shadow-xs">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-medium">
              <Crown className="size-3.5 text-warning" /> Teste grátis
            </span>
            <span className="text-muted-foreground tabular-nums">
              {dados.trial.diasRestantes} {dados.trial.diasRestantes === 1 ? "dia" : "dias"}
            </span>
          </div>
          <Progresso
            className="mt-2"
            valor={dados.trial.totalDias - dados.trial.diasRestantes}
            max={dados.trial.totalDias}
            tom={dados.trial.diasRestantes <= 3 ? "warning" : "primary"}
            rotulo="Dias de teste utilizados"
          />
          <Link
            href="/app/configuracoes?aba=assinatura"
            onClick={aoNavegar}
            className="mt-2.5 block text-xs font-medium text-primary hover:underline"
          >
            Escolher um plano →
          </Link>
        </div>
      )}

      {/* Usuário */}
      <div className={cn("flex shrink-0 items-center gap-1 border-t p-2", r && "flex-col")}>
        <MenuUsuario dados={dados} recolhida={r} aoNavegar={aoNavegar} />
        {aoRecolher && (
          <Dica texto={recolhida ? "Expandir menu (Ctrl B)" : "Recolher menu (Ctrl B)"} lado="right">
            <button
              type="button"
              onClick={aoRecolher}
              className="flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              aria-label={recolhida ? "Expandir menu lateral" : "Recolher menu lateral"}
            >
              {recolhida ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
            </button>
          </Dica>
        )}
      </div>
    </div>
  );
}

function MenuUsuario({ dados, recolhida, aoNavegar }: { dados: DadosShell; recolhida: boolean; aoNavegar?: () => void }) {
  const { resolvedTheme, setTheme } = useTheme();
  const escuro = resolvedTheme === "dark";
  return (
    <>
      <Menu>
        <MenuTrigger asChild>
          <button
            type="button"
            className={cn(
              "flex min-w-0 items-center gap-2.5 rounded-md p-1.5 text-left transition-colors outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/50",
              recolhida ? "justify-center" : "flex-1",
            )}
            aria-label="Menu do usuário"
          >
            <Avatar nome={dados.usuario.nome} className="size-7" />
            {!recolhida && (
              <>
                <span className="min-w-0 flex-1 leading-tight">
                  <span className="block truncate text-[13px] font-medium">{dados.usuario.nome}</span>
                  <span className="block truncate text-[11px] text-muted-foreground">{ROTULO_PAPEL[dados.usuario.papel]}</span>
                </span>
                <ChevronsUpDown className="size-3.5 shrink-0 text-muted-foreground" />
              </>
            )}
          </button>
        </MenuTrigger>
        <MenuContent side="top" align="start" className="w-56">
          <MenuLabel>
            <span className="block truncate text-[13px] font-medium text-foreground">{dados.usuario.nome}</span>
            <span className="block truncate font-normal">{dados.restaurante.nome}</span>
          </MenuLabel>
          <MenuSeparator />
          {dados.usuario.papel === "DONO" || dados.usuario.papel === "GERENTE" ? (
            <MenuItem asChild>
              <Link href="/app/configuracoes" onClick={aoNavegar}>
                <Settings /> Configurações
              </Link>
            </MenuItem>
          ) : null}
          <MenuItem onSelect={() => setTheme(escuro ? "light" : "dark")}>
            {escuro ? <Sun /> : <Moon />} {escuro ? "Modo claro" : "Modo escuro"}
          </MenuItem>
          <MenuSeparator />
          <MenuItem
            tom="danger"
            onSelect={() => (document.getElementById("form-sair") as HTMLFormElement | null)?.requestSubmit()}
          >
            <LogOut /> Sair
          </MenuItem>
        </MenuContent>
      </Menu>
    </>
  );
}
