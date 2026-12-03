import "server-only";
import type { Papel } from "@prisma/client";
import { ErroNegocio } from "@/lib/acao";
import { exigirRestaurante } from "@/lib/tenant";
import { planosAtivos } from "./queries";
import { BLOQUEAVEIS, RECURSOS, planoMinimo, temRecurso, type RecursoBloqueavel } from "./recursos";

/**
 * Para Server Actions: como exigirRestaurante, mas recusa quando o plano não libera o recurso.
 * As telas não chamam isto: mostram o convite de upgrade no lugar do conteúdo.
 */
export async function exigirRecurso(recurso: RecursoBloqueavel, papeis?: Papel[]) {
  const s = await exigirRestaurante(papeis);
  if (!temRecurso(s.plano.recursos, recurso)) {
    const minimo = planoMinimo(await planosAtivos(), recurso);
    throw new ErroNegocio(
      `${RECURSOS[recurso].nome} não faz parte do plano ${s.plano.nome}.${minimo ? ` Disponível a partir do plano ${minimo.nome}.` : ""}`,
    );
  }
  return s;
}

/** Para cada recurso bloqueado no plano, o nome do plano mais barato que o libera. */
export async function convitesDeUpgrade(recursos: readonly string[]): Promise<Partial<Record<RecursoBloqueavel, string>>> {
  const bloqueados = BLOQUEAVEIS.filter((r) => !temRecurso(recursos, r));
  if (!bloqueados.length) return {};
  const planos = await planosAtivos();
  return Object.fromEntries(bloqueados.flatMap((r) => {
    const p = planoMinimo(planos, r);
    return p ? [[r, p.nome]] : [];
  }));
}
