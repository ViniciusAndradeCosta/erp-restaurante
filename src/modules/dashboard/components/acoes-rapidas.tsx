"use client";

import Link from "next/link";
import { ClipboardPlus, HandCoins, PackagePlus, UserPlus, UtensilsCrossed, Wallet, Zap } from "lucide-react";
import { useShell, type AcaoRapida } from "@/components/layout/shell-context";
import { Card, CardHeader } from "@/components/ui/card";
import { Kbd } from "@/components/ui/feedback";
import { ATENDIMENTO, GESTAO, OPERA_CAIXA, pode } from "@/lib/papeis";

const tile =
  "group flex flex-col items-start gap-2 rounded-lg border bg-card p-3 text-left text-[13px] font-medium transition-all outline-none hover:-translate-y-px hover:border-primary/30 hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring/50";
const icone =
  "flex size-8 items-center justify-center rounded-md bg-muted text-muted-foreground transition-colors group-hover:bg-primary-soft group-hover:text-primary [&_svg]:size-4";

export function AcoesRapidas({ caixaAberto }: { caixaAberto: boolean }) {
  const { abrirAcao, papel, recursos } = useShell();
  const acoes: { id: AcaoRapida; rotulo: string; icone: React.ReactNode; atalho?: string; ok: boolean }[] = [
    { id: "pedido", rotulo: "Novo pedido", icone: <ClipboardPlus />, atalho: "P", ok: true },
    {
      id: "lancamento",
      rotulo: "Novo lançamento",
      icone: <HandCoins />,
      atalho: "L",
      ok: pode(papel, GESTAO) && recursos.includes("financeiro"),
    },
    { id: "estoque", rotulo: "Entrada de estoque", icone: <PackagePlus />, ok: pode(papel, GESTAO) },
    { id: "cliente", rotulo: "Novo cliente", icone: <UserPlus />, ok: pode(papel, ATENDIMENTO) },
    { id: "produto", rotulo: "Novo produto", icone: <UtensilsCrossed />, ok: pode(papel, GESTAO) },
  ];

  return (
    <Card>
      <CardHeader icone={<Zap />} titulo="Ações rápidas" descricao="Tudo a um clique (ou uma tecla)" />
      <div className="grid grid-cols-2 gap-2 px-5 pb-5">
        {acoes
          .filter((a) => a.ok)
          .map((a) => (
            <button key={a.id} type="button" onClick={() => abrirAcao(a.id)} className={tile}>
              <span className="flex w-full items-center justify-between">
                <span className={icone}>{a.icone}</span>
                {a.atalho && <Kbd>{a.atalho}</Kbd>}
              </span>
              {a.rotulo}
            </button>
          ))}
        {pode(papel, OPERA_CAIXA) && (
          <Link href="/app/caixa" className={tile}>
            <span className={icone}>
              <Wallet />
            </span>
            {caixaAberto ? "Ver caixa" : "Abrir caixa"}
          </Link>
        )}
      </div>
    </Card>
  );
}
