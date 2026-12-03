import { Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { reais } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { itensDoPlano, type PlanoVitrine } from "../recursos";

/**
 * Comparação dos planos lado a lado: cada cartão lista o que acrescenta ao anterior
 * ("Tudo do Essencial, mais:"). Usado no site e na aba Assinatura.
 * Sem `atualId` (site), o realce vai para o plano em destaque; com ele, para o plano atual.
 * As colunas seguem a largura disponível (container query), não a da tela: na aba Assinatura
 * a área útil é bem mais estreita que no site.
 */
export function CartoesPlanos({
  planos,
  atualId,
  acao,
  className,
}: {
  planos: PlanoVitrine[];
  atualId?: string;
  acao: (plano: PlanoVitrine) => React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("@container", className)}>
      <div className="grid gap-5 @3xl:grid-cols-3 @3xl:gap-4">
        {planos.map((p, i) => (
          <Cartao key={p.id} plano={p} anterior={planos[i - 1]} atualId={atualId} acao={acao} />
        ))}
      </div>
    </div>
  );
}

function Cartao({
  plano: p,
  anterior,
  atualId,
  acao,
}: {
  plano: PlanoVitrine;
  anterior?: PlanoVitrine;
  atualId?: string;
  acao: (plano: PlanoVitrine) => React.ReactNode;
}) {
  // Só diz "Tudo do X" quando o plano de fato inclui tudo do anterior.
  const acumula = anterior && anterior.recursos.every((r) => p.recursos.includes(r));
  const itens = itensDoPlano(p.recursos, acumula ? anterior.recursos : []);
  const atual = p.id === atualId;
  const realce = atualId ? atual : p.destaque;
  const selo = atual ? "Seu plano" : p.destaque ? "Mais escolhido" : null;
  return (
    <div className={cn("relative flex flex-col rounded-2xl border bg-card p-6 shadow-card", realce && "ring-2 ring-primary")}>
      {selo && (
        <span
          className={cn(
            "absolute -top-3 left-6 rounded-full px-2.5 py-0.5 text-xs font-medium",
            realce ? "bg-primary text-primary-foreground" : "border bg-card text-muted-foreground",
          )}
        >
          {selo}
        </span>
      )}
      <h3 className="font-semibold">{p.nome}</h3>
      {p.descricao && <p className="mt-1 text-[13px] text-muted-foreground">{p.descricao}</p>}
      <p className="mt-4 text-3xl font-semibold tracking-tight">
        {reais(p.preco)}
        <span className="text-sm font-normal text-muted-foreground">/mês</span>
      </p>
      <ul className="mt-5 grid gap-2.5 text-[13px]">
        <Item>Até {p.limiteUsuarios} usuários</Item>
        {acumula && <li className="pt-1 text-xs font-medium text-muted-foreground">Tudo do {anterior.nome}, mais:</li>}
        {itens.map((it) => (
          <Item key={it.codigo} emBreve={it.emBreve}>
            {it.rotulo}
          </Item>
        ))}
      </ul>
      <div className="mt-auto pt-6">{acao(p)}</div>
    </div>
  );
}

function Item({ children, emBreve }: { children: React.ReactNode; emBreve?: boolean }) {
  return (
    <li className="flex items-start gap-2">
      <Check className={cn("mt-0.5 size-4 shrink-0", emBreve ? "text-muted-foreground/60" : "text-success")} aria-hidden />
      <span className={cn(emBreve && "text-muted-foreground")}>
        {children}
        {emBreve && (
          <Badge className="ml-1.5 h-[18px] px-1 align-[1px] text-[11px]" title="Em desenvolvimento: entra no plano quando for lançado">
            em breve
          </Badge>
        )}
      </span>
    </li>
  );
}
