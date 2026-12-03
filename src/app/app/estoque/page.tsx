import type { Metadata } from "next";
import { Boxes, PackageX, TriangleAlert, Truck } from "lucide-react";
import { KpiCard, PageHeader } from "@/components/ui/kpi";
import { reais } from "@/lib/formato";
import { GESTAO } from "@/lib/papeis";
import { exigirRestaurante } from "@/lib/tenant";
import { ListaEstoque } from "@/modules/estoque/components/lista-estoque";
import { listarInsumos } from "@/modules/estoque/queries";
import { valorEmEstoque } from "@/modules/estoque/regras";
import { temRecurso } from "@/modules/planos/recursos";

export const metadata: Metadata = { title: "Estoque" };

export default async function Estoque() {
  const { restauranteId, plano } = await exigirRestaurante(GESTAO);
  // Sem a ficha técnica no plano não há baixa automática nem consumo calculado: o estoque é por entradas e inventário.
  const comFicha = temRecurso(plano.recursos, "ficha_tecnica");
  const comCusto = temRecurso(plano.recursos, "lucro_prato");
  const insumos = await listarInsumos(restauranteId);
  const esgotados = insumos.filter((i) => i.nivel === "esgotado").length;
  // "Abaixo do mínimo" inclui os esgotados (mesmo número do menu lateral).
  const criticos = insumos.filter((i) => i.nivel === "critico" || i.nivel === "esgotado").length;
  const acabando = insumos.filter((i) => i.cobertura !== null && i.cobertura < 3).length;

  return (
    <div className="animate-enter">
      <PageHeader
        titulo="Estoque"
        descricao={
          comFicha
            ? "Insumos com baixa automática pela ficha técnica a cada pedido pago."
            : "Insumos, entradas, inventário e alertas de estoque mínimo."
        }
      />
      {insumos.length > 0 && (
        <section
          className={`mb-6 grid gap-4 ${comFicha ? "sm:grid-cols-2 xl:grid-cols-4" : "sm:grid-cols-3"}`}
          aria-label="Resumo do estoque"
        >
          <KpiCard
            rotulo="Insumos cadastrados"
            valor={insumos.length}
            icone={<Boxes />}
            rodape={comCusto ? <span className="tabular-nums">{reais(valorEmEstoque(insumos))} em estoque, a preço de custo</span> : undefined}
          />
          <KpiCard rotulo="Abaixo do mínimo" valor={criticos} icone={<TriangleAlert />} destaque={criticos ? "warning" : undefined} />
          <KpiCard rotulo="Esgotados" valor={esgotados} icone={<PackageX />} destaque={esgotados ? "danger" : undefined} />
          {comFicha && (
            <KpiCard
              rotulo="Acabam em até 3 dias"
              valor={acabando}
              icone={<Truck />}
              rodape="Pelo consumo médio dos últimos 7 dias"
              destaque={acabando ? "warning" : undefined}
            />
          )}
        </section>
      )}
      <ListaEstoque insumos={insumos} />
    </div>
  );
}
