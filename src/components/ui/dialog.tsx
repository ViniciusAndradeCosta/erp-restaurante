"use client";

import { Dialog as D } from "radix-ui";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export const Dialog = D.Root;
export const DialogTrigger = D.Trigger;
export const DialogClose = D.Close;

const overlay =
  "fixed inset-0 z-50 bg-zinc-950/40 backdrop-blur-[2px] data-[state=open]:animate-fade-in data-[state=closed]:animate-fade-out dark:bg-black/60";

export function DialogContent({
  className,
  children,
  semFechar,
  ...props
}: React.ComponentProps<typeof D.Content> & { semFechar?: boolean }) {
  return (
    <D.Portal>
      <D.Overlay className={overlay} />
      <D.Content
        className={cn(
          "fixed inset-0 z-50 m-auto h-fit max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto",
          "rounded-xl border bg-popover p-6 text-popover-foreground shadow-pop outline-none",
          "data-[state=open]:animate-dialog-in data-[state=closed]:animate-dialog-out",
          className,
        )}
        {...props}
      >
        {children}
        {!semFechar && (
          <D.Close
            className="absolute top-4 right-4 flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
            aria-label="Fechar"
          >
            <X className="size-4" />
          </D.Close>
        )}
      </D.Content>
    </D.Portal>
  );
}

export function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("mb-5 grid gap-1 pr-8", className)} {...props} />;
}

export function DialogTitle({ className, ...props }: React.ComponentProps<typeof D.Title>) {
  return <D.Title className={cn("text-base font-semibold tracking-tight", className)} {...props} />;
}

export function DialogDescription({ className, ...props }: React.ComponentProps<typeof D.Description>) {
  return <D.Description className={cn("text-[13px] text-muted-foreground", className)} {...props} />;
}

export function DialogFooter({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end", className)} {...props} />;
}

// ---------- Sheet (gaveta lateral) para cadastros e edições rápidas ----------

export function SheetContent({
  className,
  children,
  lado = "direita",
  ...props
}: React.ComponentProps<typeof D.Content> & { lado?: "direita" | "esquerda" }) {
  return (
    <D.Portal>
      <D.Overlay className={overlay} />
      <D.Content
        className={cn(
          "fixed inset-y-0 z-50 flex h-dvh w-full flex-col bg-popover text-popover-foreground shadow-pop outline-none",
          lado === "direita"
            ? "right-0 border-l sm:max-w-md data-[state=open]:animate-sheet-in data-[state=closed]:animate-sheet-out"
            : "left-0 max-w-72 border-r data-[state=open]:animate-sheet-left-in data-[state=closed]:animate-sheet-left-out",
          className,
        )}
        {...props}
      >
        {children}
      </D.Content>
    </D.Portal>
  );
}

export function SheetHeader({
  titulo,
  descricao,
  icone,
  className,
}: {
  titulo: React.ReactNode;
  descricao?: React.ReactNode;
  icone?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-start gap-3 border-b px-5 py-4", className)}>
      {icone && (
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary-soft-foreground [&_svg]:size-[18px]">
          {icone}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <D.Title className="text-base font-semibold tracking-tight">{titulo}</D.Title>
        {descricao ? (
          <D.Description className="text-[13px] text-muted-foreground">{descricao}</D.Description>
        ) : (
          <D.Description className="sr-only">Formulário</D.Description>
        )}
      </div>
      <D.Close
        className="flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        aria-label="Fechar"
      >
        <X className="size-4" />
      </D.Close>
    </div>
  );
}

export function SheetBody({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("flex-1 overflow-y-auto px-5 py-5", className)} {...props} />;
}

export function SheetFooter({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("flex items-center justify-end gap-2 border-t bg-muted/30 px-5 py-3", className)} {...props} />;
}
