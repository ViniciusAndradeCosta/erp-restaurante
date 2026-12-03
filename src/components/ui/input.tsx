"use client";

import { useState } from "react";
import { ChevronDown, Eye, EyeOff } from "lucide-react";
import { centavosParaTexto, tentarCentavos } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { campoBase } from "./estilos";

type InputProps = React.ComponentProps<"input"> & {
  icone?: React.ReactNode;
  sufixo?: React.ReactNode;
  invalido?: boolean;
  wrapperClassName?: string;
};

export function Input({ className, icone, sufixo, invalido, wrapperClassName, ...props }: InputProps) {
  const input = (
    <input
      aria-invalid={invalido || undefined}
      className={cn(campoBase, "h-9 px-3", icone && "pl-9", sufixo && "pr-10", className)}
      {...props}
    />
  );
  // wrapperClassName também vale sem ícone (largura e flex do campo dentro de linhas e grades).
  if (!icone && !sufixo && !wrapperClassName) return input;
  return (
    <div className={cn("relative", wrapperClassName)}>
      {icone && (
        <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted-foreground [&_svg]:size-4">
          {icone}
        </span>
      )}
      {input}
      {sufixo && <span className="absolute inset-y-0 right-1 flex items-center">{sufixo}</span>}
    </div>
  );
}

export function InputSenha(props: Omit<InputProps, "type" | "sufixo">) {
  const [visivel, setVisivel] = useState(false);
  return (
    <Input
      {...props}
      type={visivel ? "text" : "password"}
      sufixo={
        <button
          type="button"
          onClick={() => setVisivel((v) => !v)}
          className="flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground"
          aria-label={visivel ? "Ocultar senha" : "Mostrar senha"}
          tabIndex={-1}
        >
          {visivel ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      }
    />
  );
}

/** Campo de valor em reais: aceita "12,5" e formata para "12,50" ao sair. */
export function InputDinheiro({
  className,
  defaultValue,
  onBlur,
  ...props
}: Omit<InputProps, "icone" | "type">) {
  return (
    <Input
      inputMode="decimal"
      autoComplete="off"
      icone={<span className="text-xs font-medium">R$</span>}
      className={cn("tabular-nums", className)}
      defaultValue={defaultValue}
      onBlur={(e) => {
        const c = tentarCentavos(e.currentTarget.value);
        if (c !== null) e.currentTarget.value = centavosParaTexto(c);
        onBlur?.(e);
      }}
      {...props}
    />
  );
}

export function Textarea({ className, invalido, ...props }: React.ComponentProps<"textarea"> & { invalido?: boolean }) {
  return (
    <textarea
      aria-invalid={invalido || undefined}
      className={cn(campoBase, "min-h-20 resize-y px-3 py-2", className)}
      {...props}
    />
  );
}

export function Select({
  className,
  invalido,
  children,
  wrapperClassName,
  ...props
}: React.ComponentProps<"select"> & { invalido?: boolean; wrapperClassName?: string }) {
  return (
    <div className={cn("relative", wrapperClassName)}>
      <select
        aria-invalid={invalido || undefined}
        className={cn(campoBase, "h-9 appearance-none pr-9 pl-3", className)}
        {...props}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" />
    </div>
  );
}

export function Checkbox({ className, ...props }: Omit<React.ComponentProps<"input">, "type">) {
  return (
    <input
      type="checkbox"
      className={cn("size-4 shrink-0 cursor-pointer rounded border-input accent-primary", className)}
      {...props}
    />
  );
}
