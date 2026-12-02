import { cloneElement, isValidElement } from "react";
import { LoaderCircle } from "lucide-react";
import { cn } from "@/lib/utils";

const variantes = {
  primary: "bg-primary text-primary-foreground shadow-xs hover:bg-primary-hover",
  secondary: "border border-border bg-card text-foreground shadow-xs hover:bg-accent",
  ghost: "text-muted-foreground hover:bg-accent hover:text-foreground",
  soft: "bg-primary-soft text-primary-soft-foreground hover:brightness-95 dark:hover:brightness-125",
  danger: "bg-danger text-white shadow-xs hover:bg-danger/90",
  "danger-ghost": "text-danger hover:bg-danger-soft",
  link: "h-auto px-0 text-primary underline-offset-4 hover:underline",
} as const;

const tamanhos = {
  xs: "h-7 gap-1 rounded-md px-2 text-xs",
  sm: "h-8 gap-1.5 rounded-md px-3 text-[13px]",
  md: "h-9 gap-2 rounded-lg px-3.5 text-sm",
  lg: "h-11 gap-2 rounded-lg px-5 text-[15px]",
  icon: "size-9 rounded-lg",
  "icon-sm": "size-8 rounded-md",
  "icon-xs": "size-7 rounded-md",
} as const;

export type Variante = keyof typeof variantes;
export type Tamanho = keyof typeof tamanhos;

export type ButtonProps = React.ComponentProps<"button"> & {
  variante?: Variante;
  tamanho?: Tamanho;
  /** Aplica o estilo no filho (ex.: <Link>) em vez de renderizar <button>. */
  asChild?: boolean;
  carregando?: boolean;
};

export function buttonClasses(variante: Variante = "primary", tamanho: Tamanho = "md") {
  return cn(
    "inline-flex shrink-0 items-center justify-center font-medium whitespace-nowrap select-none",
    "transition-[color,background-color,border-color,box-shadow,transform,filter] duration-150",
    "outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
    "disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98]",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
    variantes[variante],
    tamanhos[tamanho],
  );
}

export function Button({
  className,
  variante = "primary",
  tamanho = "md",
  asChild,
  carregando,
  disabled,
  children,
  ...props
}: ButtonProps) {
  const classes = cn(buttonClasses(variante, tamanho), className);
  if (asChild && isValidElement<{ className?: string }>(children)) {
    return cloneElement(children, { ...(props as object), className: cn(classes, children.props.className) });
  }
  return (
    <button
      className={classes}
      disabled={disabled || carregando}
      aria-busy={carregando || undefined}
      {...props}
    >
      {carregando && <LoaderCircle className="animate-spin" aria-hidden />}
      {children}
    </button>
  );
}
