"use client";

import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";
import { Switch as S } from "radix-ui";
import { Monitor, Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";
import { Dica } from "./menu";

/** Controle segmentado: filtros rápidos e alternância de visão. */
export function Segmentado<V extends string>({
  valor,
  aoMudar,
  opcoes,
  className,
  tamanho = "md",
  rotulo,
}: {
  valor: V;
  aoMudar: (v: V) => void;
  opcoes: { valor: V; rotulo: React.ReactNode; contagem?: number; icone?: React.ReactNode }[];
  className?: string;
  tamanho?: "sm" | "md";
  rotulo?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={rotulo}
      className={cn("inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-lg bg-muted p-0.5", className)}
    >
      {opcoes.map((o) => {
        const ativo = o.valor === valor;
        return (
          <button
            key={o.valor}
            type="button"
            role="radio"
            aria-checked={ativo}
            onClick={() => aoMudar(o.valor)}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 rounded-md font-medium whitespace-nowrap transition-all outline-none",
              "focus-visible:ring-2 focus-visible:ring-ring/50 [&_svg]:size-3.5",
              tamanho === "sm" ? "h-7 px-2.5 text-xs" : "h-8 px-3 text-[13px]",
              ativo
                ? "bg-card text-foreground shadow-xs ring-1 ring-border dark:bg-accent"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {o.icone}
            {o.rotulo}
            {o.contagem !== undefined && (
              <span
                className={cn(
                  "rounded px-1 text-[11px] tabular-nums",
                  ativo ? "bg-muted text-foreground" : "text-muted-foreground",
                )}
              >
                {o.contagem}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function Switch({ className, ...props }: React.ComponentProps<typeof S.Root>) {
  return (
    <S.Root
      className={cn(
        "peer inline-flex h-5 w-9 shrink-0 items-center rounded-full border border-transparent shadow-xs transition-colors outline-none",
        "focus-visible:ring-2 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50",
        "data-[state=checked]:bg-primary data-[state=unchecked]:bg-input",
        className,
      )}
      {...props}
    >
      <S.Thumb className="pointer-events-none block size-4 rounded-full bg-white shadow-sm ring-0 transition-transform data-[state=checked]:translate-x-4 data-[state=unchecked]:translate-x-0" />
    </S.Root>
  );
}

const vazio = () => () => {};
/** true só depois da hidratação (evita divergência de tema no SSR). */
export function useMontado() {
  return useSyncExternalStore(
    vazio,
    () => true,
    () => false,
  );
}

/** Alterna claro/escuro com um clique. */
export function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  const montado = useMontado();
  const escuro = montado && resolvedTheme === "dark";
  return (
    <Dica texto={escuro ? "Modo claro" : "Modo escuro"} lado="bottom">
      <button
        type="button"
        onClick={() => setTheme(escuro ? "light" : "dark")}
        className={cn(
          "relative flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",
          className,
        )}
        aria-label="Alternar tema claro/escuro"
      >
        <Sun className={cn("size-4 transition-all", escuro ? "scale-0 -rotate-90 opacity-0" : "scale-100 rotate-0")} />
        <Moon
          className={cn(
            "absolute size-4 transition-all",
            escuro ? "scale-100 rotate-0" : "scale-0 rotate-90 opacity-0",
          )}
        />
      </button>
    </Dica>
  );
}

/** Seletor de tema com 3 opções (usado em Configurações). */
export function SeletorTema() {
  const { theme, setTheme } = useTheme();
  const montado = useMontado();
  const atual = (montado ? theme : "system") as "light" | "dark" | "system";
  return (
    <Segmentado
      rotulo="Tema"
      valor={atual}
      aoMudar={(v) => setTheme(v)}
      opcoes={[
        { valor: "light", rotulo: "Claro", icone: <Sun /> },
        { valor: "dark", rotulo: "Escuro", icone: <Moon /> },
        { valor: "system", rotulo: "Sistema", icone: <Monitor /> },
      ]}
    />
  );
}
