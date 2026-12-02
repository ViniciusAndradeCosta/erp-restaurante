"use client";

import { createContext, useContext } from "react";
import type { Papel } from "@prisma/client";
import type { RecursoBloqueavel } from "@/modules/planos/recursos";

export type AcaoRapida = "pedido" | "lancamento" | "produto" | "cliente" | "estoque";

type Shell = {
  papel: Papel;
  demo: boolean;
  /** Códigos dos recursos que o plano do restaurante libera. */
  recursos: readonly string[];
  /** Para cada recurso bloqueado, o plano mais barato que o libera. */
  upgrade: Partial<Record<RecursoBloqueavel, string>>;
  abrirBusca: () => void;
  abrirAcao: (acao: AcaoRapida) => void;
};

export const ShellContext = createContext<Shell>({
  papel: "GARCOM",
  demo: false,
  recursos: [],
  upgrade: {},
  abrirBusca: () => {},
  abrirAcao: () => {},
});

/** Acesso às ações globais do app (busca e cadastros rápidos) de qualquer tela. */
export const useShell = () => useContext(ShellContext);

/** Se o plano libera o recurso e, se não, qual plano libera (para o convite de upgrade). */
export function useRecurso(recurso: RecursoBloqueavel) {
  const { recursos, upgrade } = useShell();
  return { liberado: recursos.includes(recurso), plano: upgrade[recurso] };
}
