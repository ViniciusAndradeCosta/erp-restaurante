import { cookies } from "next/headers";
import { AppShell } from "@/components/layout/app-shell";
import { db } from "@/lib/db";
import { exigirRestaurante } from "@/lib/tenant";
import { contadoresShell } from "@/modules/dashboard/queries";
import { convitesDeUpgrade } from "@/modules/planos/acesso";
import { temRecurso } from "@/modules/planos/recursos";

const DIAS_TRIAL = 14;

export default async function LayoutApp({ children }: { children: React.ReactNode }) {
  const s = await exigirRestaurante();
  const [restaurante, contadores, upgrade, jar] = await Promise.all([
    db.restaurante.findUnique({
      where: { id: s.restauranteId },
      select: { nome: true, demo: true, assinatura: { select: { status: true, fimTrial: true } } },
    }),
    contadoresShell(s.restauranteId, { financeiro: temRecurso(s.plano.recursos, "financeiro") }),
    convitesDeUpgrade(s.plano.recursos),
    cookies(),
  ]);
  const a = restaurante?.assinatura;
  const diasTrial =
    // eslint-disable-next-line react-hooks/purity -- Server Component: renderiza uma vez por requisição.
    a?.status === "TRIAL" && a.fimTrial ? Math.max(0, Math.ceil((a.fimTrial.getTime() - Date.now()) / 864e5)) : null;

  return (
    <AppShell
      recolhidaInicial={jar.get("sidebar_recolhida")?.value === "1"}
      dados={{
        usuario: { nome: s.nome, papel: s.papel },
        restaurante: { nome: restaurante?.nome ?? "Meu restaurante", plano: s.plano.nome, demo: Boolean(restaurante?.demo) },
        recursos: s.plano.recursos,
        upgrade,
        trial: diasTrial !== null && !restaurante?.demo ? { diasRestantes: diasTrial, totalDias: DIAS_TRIAL } : null,
        contadores,
      }}
    >
      {children}
    </AppShell>
  );
}
