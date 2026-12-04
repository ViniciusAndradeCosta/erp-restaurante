"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import { Dialog, DialogTitle, SheetContent } from "@/components/ui/dialog";
import { GESTAO, pode } from "@/lib/papeis";
import { sair } from "@/modules/auth/actions";
import { LancamentoSheet } from "@/modules/financeiro/components/lancamento-sheet";
import { ProdutoSheet } from "@/modules/cardapio/components/produto-sheet";
import { ClienteSheet } from "@/modules/clientes/components/cliente-sheet";
import { MovimentoEstoqueDialog } from "@/modules/estoque/components/movimento-dialog";
import { NovoPedidoDialog } from "@/modules/vendas/components/novo-pedido-dialog";
import { PulsoPedidos } from "@/modules/vendas/components/pulso-pedidos";
import { CommandPalette } from "./command-palette";
import { Header } from "./header";
import { ShellContext, type AcaoRapida } from "./shell-context";
import { Sidebar, type DadosShell } from "./sidebar";

const COOKIE_SIDEBAR = "sidebar_recolhida";

function digitando(alvo: EventTarget | null) {
  const el = alvo as HTMLElement | null;
  return !!el && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));
}

export function AppShell({
  dados,
  recolhidaInicial,
  children,
}: {
  dados: DadosShell;
  recolhidaInicial: boolean;
  children: React.ReactNode;
}) {
  const [recolhida, setRecolhida] = useState(recolhidaInicial);
  const [menuMobile, setMenuMobile] = useState(false);
  const [busca, setBusca] = useState(false);
  const [acao, setAcao] = useState<AcaoRapida | null>(null);
  const papel = dados.usuario.papel;
  const lancamentos = pode(papel, GESTAO) && dados.recursos.includes("financeiro");

  const alternarSidebar = useCallback(() => {
    setRecolhida((r) => {
      document.cookie = `${COOKIE_SIDEBAR}=${r ? "0" : "1"}; path=/; max-age=31536000; samesite=lax`;
      return !r;
    });
  }, []);

  // Atalhos globais: Ctrl/Cmd+K busca, Ctrl/Cmd+B menu, P novo pedido, L novo lançamento, / busca.
  useEffect(() => {
    function aoTeclar(e: KeyboardEvent) {
      const mod = e.metaKey || e.ctrlKey;
      const tecla = e.key.toLowerCase();
      if (mod && tecla === "k") {
        e.preventDefault();
        setBusca((b) => !b);
        return;
      }
      if (mod && tecla === "b") {
        e.preventDefault();
        alternarSidebar();
        return;
      }
      if (mod || e.altKey || digitando(e.target) || document.querySelector("[role=dialog]")) return;
      if (tecla === "/") {
        e.preventDefault();
        setBusca(true);
      } else if (tecla === "p") {
        e.preventDefault();
        setAcao("pedido");
      } else if (tecla === "l" && lancamentos) {
        e.preventDefault();
        setAcao("lancamento");
      }
    }
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [alternarSidebar, lancamentos]);

  const shell = useMemo(
    () => ({
      papel,
      demo: dados.restaurante.demo,
      recursos: dados.recursos,
      upgrade: dados.upgrade,
      abrirBusca: () => setBusca(true),
      abrirAcao: (a: AcaoRapida) => setAcao(a),
    }),
    [papel, dados.restaurante.demo, dados.recursos, dados.upgrade],
  );
  const fecharAcao = (v: boolean) => !v && setAcao(null);

  return (
    <ShellContext.Provider value={shell}>
      <form id="form-sair" action={sair} className="hidden" />
      <div className="flex min-h-dvh">
        <aside
          className={`sticky top-0 hidden h-dvh shrink-0 border-r bg-sidebar transition-[width] duration-200 ease-out md:block ${
            recolhida ? "w-[60px]" : "w-60"
          }`}
        >
          <Sidebar dados={dados} recolhida={recolhida} aoRecolher={alternarSidebar} aoBuscar={() => setBusca(true)} />
        </aside>

        <Dialog open={menuMobile} onOpenChange={setMenuMobile}>
          <SheetContent lado="esquerda" className="bg-sidebar md:hidden" aria-describedby={undefined}>
            <DialogTitle className="sr-only">Menu</DialogTitle>
            <Sidebar
              dados={dados}
              recolhida={false}
              mobile
              aoBuscar={() => {
                setMenuMobile(false);
                setBusca(true);
              }}
              aoNavegar={() => setMenuMobile(false)}
            />
          </SheetContent>
        </Dialog>

        <div className="flex min-w-0 flex-1 flex-col">
          {dados.restaurante.demo && <BannerDemo />}
          <Header aoAbrirMenu={() => setMenuMobile(true)} />
          <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
            <div className="mx-auto w-full max-w-[1360px]">{children}</div>
          </main>
        </div>
      </div>

      <PulsoPedidos />
      <CommandPalette aberto={busca} aoMudar={setBusca} />
      <NovoPedidoDialog aberto={acao === "pedido"} aoMudar={fecharAcao} />
      {lancamentos && <LancamentoSheet aberto={acao === "lancamento"} aoMudar={fecharAcao} />}
      <ProdutoSheet aberto={acao === "produto"} aoMudar={fecharAcao} />
      <ClienteSheet aberto={acao === "cliente"} aoMudar={fecharAcao} />
      <MovimentoEstoqueDialog aberto={acao === "estoque"} aoMudar={fecharAcao} />
    </ShellContext.Provider>
  );
}

function BannerDemo() {
  return (
    <p className="border-b border-primary/15 bg-primary-soft px-4 py-2 text-center text-[13px] text-primary-soft-foreground">
      <Sparkles className="mr-1.5 inline size-3.5 -translate-y-px" aria-hidden />
      <strong className="font-semibold">Modo demonstração:</strong> dados fictícios, apagados em 24h.
      <span className="hidden md:inline"> Fique à vontade para testar tudo.</span>
      <Link href="/cadastro" className="ml-2 inline-flex items-center gap-1 font-semibold whitespace-nowrap underline-offset-4 hover:underline">
        Criar minha conta grátis <ArrowRight className="size-3.5" />
      </Link>
    </p>
  );
}
