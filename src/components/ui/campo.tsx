import { CircleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

export function Label({ className, ...props }: React.ComponentProps<"label">) {
  return <label className={cn("text-[13px] font-medium text-foreground", className)} {...props} />;
}

/** Rótulo + controle + dica/erro, com espaçamento consistente. */
export function Campo({
  rotulo,
  htmlFor,
  erro,
  dica,
  opcional,
  acao,
  className,
  children,
}: {
  rotulo?: React.ReactNode;
  htmlFor?: string;
  erro?: string;
  dica?: React.ReactNode;
  opcional?: boolean;
  acao?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("grid gap-1.5", className)}>
      {(rotulo || acao) && (
        <div className="flex items-center justify-between gap-2">
          {rotulo && (
            <Label htmlFor={htmlFor}>
              {rotulo}
              {opcional && <span className="ml-1 font-normal text-muted-foreground">(opcional)</span>}
            </Label>
          )}
          {acao}
        </div>
      )}
      {children}
      {erro ? (
        <p className="flex items-center gap-1 text-xs text-danger" role="alert">
          <CircleAlert className="size-3.5 shrink-0" />
          {erro}
        </p>
      ) : dica ? (
        <p className="text-xs text-muted-foreground">{dica}</p>
      ) : null}
    </div>
  );
}
