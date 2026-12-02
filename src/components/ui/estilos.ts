import { cn } from "@/lib/utils";

/** Estilo base de campos de formulário (input, select, textarea). */
export const campoBase = cn(
  "w-full min-w-0 rounded-lg border border-input bg-card text-sm text-foreground shadow-xs",
  "transition-[border-color,box-shadow] duration-150 outline-none",
  "placeholder:text-muted-foreground/70",
  "focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/20",
  "disabled:cursor-not-allowed disabled:opacity-60",
  "aria-[invalid=true]:border-danger aria-[invalid=true]:ring-danger/15",
);

/** Superfície flutuante (menus, popovers). */
export const superficiePop = cn(
  "z-50 overflow-hidden rounded-lg border bg-popover text-popover-foreground shadow-pop",
  "data-[state=open]:animate-pop-in data-[state=closed]:animate-pop-out",
);

export type Tom = "neutral" | "primary" | "success" | "warning" | "danger" | "info";

export const tomSuave: Record<Tom, string> = {
  neutral: "bg-muted text-muted-foreground",
  primary: "bg-primary-soft text-primary-soft-foreground",
  success: "bg-success-soft text-success-soft-foreground",
  warning: "bg-warning-soft text-warning-soft-foreground",
  danger: "bg-danger-soft text-danger-soft-foreground",
  info: "bg-info-soft text-info-soft-foreground",
};

export const tomSolido: Record<Tom, string> = {
  neutral: "bg-muted-foreground",
  primary: "bg-primary",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
  info: "bg-info",
};

export const tomTexto: Record<Tom, string> = {
  neutral: "text-muted-foreground",
  primary: "text-primary",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
  info: "text-info",
};
