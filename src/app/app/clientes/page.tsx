import type { Metadata } from "next";
import { Repeat, Sparkles, UsersRound, Wallet } from "lucide-react";
import { KpiCard, PageHeader } from "@/components/ui/kpi";
import { reais } from "@/lib/formato";
import { ATENDIMENTO, GESTAO, pode } from "@/lib/papeis";
import { exigirRestaurante } from "@/lib/tenant";
import { ListaClientes } from "@/modules/clientes/components/lista-clientes";
import { listarClientes } from "@/modules/clientes/queries";

export const metadata: Metadata = { title: "Clientes" };

export default async function Clientes({ searchParams }: { searchParams: Promise<{ cliente?: string }> }) {
  const { restauranteId, papel } = await exigirRestaurante(ATENDIMENTO);
  const [clientes, sp] = await Promise.all([listarClientes(restauranteId), searchParams]);
  const comPedidos = clientes.filter((c) => c.pedidos > 0);
  const recorrentes = clientes.filter((c) => c.pedidos >= 2).length;
  const totalGasto = comPedidos.reduce((s, c) => s + c.total, 0);
  const pedidos = comPedidos.reduce((s, c) => s + c.pedidos, 0);

  return (
    <div className="animate-enter">
      <PageHeader titulo="Clientes" descricao="Cadastro, frequência e consumo de cada cliente." />
      {clientes.length > 0 && (
        <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Resumo de clientes">
          <KpiCard rotulo="Clientes cadastrados" valor={clientes.length} icone={<UsersRound />} />
          <KpiCard rotulo="Novos no mês" valor={clientes.filter((c) => c.novo).length} icone={<Sparkles />} />
          <KpiCard
            rotulo="Taxa de recorrência"
            valor={comPedidos.length ? `${Math.round((recorrentes / comPedidos.length) * 100)}%` : "—"}
            icone={<Repeat />}
            rodape={`${recorrentes} clientes com 2+ pedidos`}
          />
          <KpiCard rotulo="Ticket médio identificado" valor={pedidos ? reais(Math.round(totalGasto / pedidos)) : "—"} icone={<Wallet />} rodape="Pedidos pagos com cliente vinculado" />
        </section>
      )}
      <ListaClientes
        key={sp.cliente ?? ""}
        clientes={clientes}
        podeExcluir={pode(papel, GESTAO)}
        clienteInicial={sp.cliente}
        // eslint-disable-next-line react-hooks/purity -- Server Component: renderiza uma vez por requisição.
        agora={Date.now()}
      />
    </div>
  );
}
