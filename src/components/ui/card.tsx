import { cn } from "@/lib/utils";

export function Card({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("rounded-xl border bg-card text-card-foreground shadow-card", className)} {...props} />;
}

export function CardHeader({
  className,
  titulo,
  descricao,
  acao,
  icone,
  children,
}: {
  className?: string;
  titulo?: React.ReactNode;
  descricao?: React.ReactNode;
  acao?: React.ReactNode;
  icone?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className={cn("flex items-start justify-between gap-3 px-5 pt-4 pb-3", className)}>
      <div className="flex min-w-0 items-start gap-2.5">
        {icone && (
          <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground [&_svg]:size-4">
            {icone}
          </span>
        )}
        <div className="min-w-0">
          {titulo && <h2 className="text-sm leading-6 font-semibold tracking-tight">{titulo}</h2>}
          {descricao && <p className="text-[13px] text-muted-foreground">{descricao}</p>}
          {children}
        </div>
      </div>
      {acao && <div className="flex shrink-0 items-center gap-1">{acao}</div>}
    </div>
  );
}

export function CardContent({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("px-5 pb-5", className)} {...props} />;
}

export function CardFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn("flex items-center gap-2 border-t bg-muted/40 px-5 py-3 text-[13px] text-muted-foreground", className)}
      {...props}
    />
  );
}
