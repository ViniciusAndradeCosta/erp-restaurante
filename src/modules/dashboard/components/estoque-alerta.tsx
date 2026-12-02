import Link from "next/link";
import { ArrowRight, PackageCheck, Package } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardFooter, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";
import { MedidorEstoque } from "@/modules/estoque/components/medidor-estoque";
import { NIVEL_ESTOQUE, qtd, textoCobertura, type NivelEstoque } from "@/modules/estoque/regras";

type Item = {
  id: string;
  nome: string;
  unidade: string;
  quantidade: number;
  minimo: number;
  cobertura: number | null;
  nivel: NivelEstoque;
};

export function EstoqueAlerta({
  itens,
  abaixoMinimo,
  emAtencao,
  totalInsumos,
  comCobertura,
}: {
  itens: Item[];
  abaixoMinimo: number;
  emAtencao: number;
  totalInsumos: number;
  /** A cobertura em dias depende da ficha técnica; sem ela no plano, vale só o estoque mínimo. */
  comCobertura: boolean;
}) {
  const partes = [
    abaixoMinimo ? `${abaixoMinimo} abaixo do mínimo` : null,
    emAtencao ? `${emAtencao} em atenção` : null,
  ].filter(Boolean);
  return (
    <Card className="flex flex-col">
      <CardHeader
        icone={<Package />}
        titulo="Estoque crítico"
        descricao={
          partes.length ? partes.join(" · ") : comCobertura ? "Cobertura calculada pelas vendas" : "Alertas pelo estoque mínimo"
        }
      />
      <div className="flex-1 px-5 pb-4">
        {itens.length === 0 ? (
          <EmptyState
            compacto
            icone={<PackageCheck />}
            titulo={totalInsumos ? "Estoque em dia" : "Nenhum insumo cadastrado"}
            descricao={
              totalInsumos
                ? "Nenhum insumo abaixo do mínimo. Avisamos quando algo estiver acabando."
                : comCobertura
                  ? "Cadastre insumos e fichas técnicas para receber alertas automáticos."
                  : "Cadastre insumos com estoque mínimo para receber alertas automáticos."
            }
          />
        ) : (
          <ul className="grid gap-3.5">
            {itens.map((i) => (
              <li key={i.id}>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className="truncate text-[13px] font-medium">{i.nome}</span>
                  <Badge tom={NIVEL_ESTOQUE[i.nivel].tom} ponto>
                    {comCobertura && (i.nivel === "ok" || i.nivel === "atencao")
                      ? textoCobertura(i.cobertura)
                      : NIVEL_ESTOQUE[i.nivel].rotulo}
                  </Badge>
                </div>
                <MedidorEstoque quantidade={i.quantidade} minimo={i.minimo} nivel={i.nivel} />
                <p className="mt-1 flex justify-between text-[11px] text-muted-foreground tabular-nums">
                  <span>
                    {qtd(i.quantidade, i.unidade)} · mín. {qtd(i.minimo, i.unidade)}
                  </span>
                  {comCobertura && <span>{textoCobertura(i.cobertura)}</span>}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
      <CardFooter>
        <Link href="/app/estoque" className="flex items-center gap-1 font-medium text-foreground hover:text-primary">
          Gerenciar estoque <ArrowRight className="size-3.5" />
        </Link>
      </CardFooter>
    </Card>
  );
}
