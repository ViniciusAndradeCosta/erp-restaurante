"use client";

import { createContext, useCallback, useContext, useRef, useState } from "react";
import { ThemeProvider, useTheme } from "next-themes";
import { AlertDialog } from "radix-ui";
import { Toaster as Sonner } from "sonner";
import { CircleAlert, CircleCheck, Info, LoaderCircle, TriangleAlert } from "lucide-react";
import { buttonClasses } from "@/components/ui/button";
import { TooltipProvider } from "@/components/ui/menu";
import { cn } from "@/lib/utils";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <TooltipProvider delayDuration={250} skipDelayDuration={150}>
        <ConfirmProvider>
          {children}
          <Toaster />
        </ConfirmProvider>
      </TooltipProvider>
    </ThemeProvider>
  );
}

function Toaster() {
  const { resolvedTheme } = useTheme();
  return (
    <Sonner
      theme={resolvedTheme === "dark" ? "dark" : "light"}
      // Topo, abaixo do header: não cobre os botões de ação do rodapé dos painéis.
      position="top-right"
      offset={{ top: 68, right: 20 }}
      mobileOffset={{ top: 64 }}
      closeButton
      gap={8}
      icons={{
        success: <CircleCheck className="size-4 text-success" />,
        error: <CircleAlert className="size-4 text-danger" />,
        warning: <TriangleAlert className="size-4 text-warning" />,
        info: <Info className="size-4 text-info" />,
        loading: <LoaderCircle className="size-4 animate-spin text-muted-foreground" />,
      }}
      toastOptions={{
        classNames: {
          toast: "!rounded-xl !border-border !bg-popover !text-popover-foreground !shadow-pop !gap-2.5 !text-[13px]",
          description: "!text-muted-foreground",
          actionButton: "!bg-primary !text-primary-foreground !rounded-md !font-medium",
          cancelButton: "!bg-muted !text-foreground !rounded-md",
          closeButton: "!border-border !bg-popover !text-muted-foreground hover:!text-foreground",
        },
      }}
    />
  );
}

// ---------- Confirmação de ações destrutivas (promise-based) ----------

type OpcoesConfirmacao = {
  titulo: string;
  descricao?: React.ReactNode;
  confirmar?: string;
  cancelar?: string;
  perigo?: boolean;
};

const ConfirmCtx = createContext<(o: OpcoesConfirmacao) => Promise<boolean>>(async () => false);

/** const confirmar = useConfirmar(); if (await confirmar({ titulo: "Excluir?" })) ... */
export const useConfirmar = () => useContext(ConfirmCtx);

function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [aberto, setAberto] = useState(false);
  const [opcoes, setOpcoes] = useState<OpcoesConfirmacao>({ titulo: "" });
  const resolver = useRef<(v: boolean) => void>(() => {});

  const confirmar = useCallback((o: OpcoesConfirmacao) => {
    setOpcoes(o);
    setAberto(true);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const fechar = (valor: boolean) => {
    resolver.current(valor);
    setAberto(false);
  };

  return (
    <ConfirmCtx.Provider value={confirmar}>
      {children}
      <AlertDialog.Root open={aberto} onOpenChange={(o) => !o && fechar(false)}>
        <AlertDialog.Portal>
          <AlertDialog.Overlay className="fixed inset-0 z-50 bg-zinc-950/40 backdrop-blur-[2px] data-[state=open]:animate-fade-in data-[state=closed]:animate-fade-out dark:bg-black/60" />
          <AlertDialog.Content className="fixed inset-0 z-50 m-auto h-fit w-[calc(100%-2rem)] max-w-md rounded-xl border bg-popover p-6 text-popover-foreground shadow-pop data-[state=open]:animate-dialog-in data-[state=closed]:animate-dialog-out">
            <div className="flex gap-4">
              {opcoes.perigo && (
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-danger-soft text-danger">
                  <TriangleAlert className="size-5" />
                </span>
              )}
              <div className="grid gap-1.5">
                <AlertDialog.Title className="text-base font-semibold tracking-tight">{opcoes.titulo}</AlertDialog.Title>
                <AlertDialog.Description className="text-[13px] text-muted-foreground">
                  {opcoes.descricao ?? "Essa ação não pode ser desfeita."}
                </AlertDialog.Description>
              </div>
            </div>
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <AlertDialog.Cancel className={buttonClasses("secondary")} onClick={() => fechar(false)}>
                {opcoes.cancelar ?? "Cancelar"}
              </AlertDialog.Cancel>
              <AlertDialog.Action
                className={cn(buttonClasses(opcoes.perigo ? "danger" : "primary"))}
                onClick={() => fechar(true)}
              >
                {opcoes.confirmar ?? "Confirmar"}
              </AlertDialog.Action>
            </div>
          </AlertDialog.Content>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </ConfirmCtx.Provider>
  );
}
