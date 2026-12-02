"use client";

import { createContext, useContext } from "react";
import type { Papel } from "@prisma/client";

export type AcaoRapida = "pedido" | "lancamento" | "produto" | "cliente" | "estoque";

type Shell = {
  papel: Papel;
  demo: boolean;
  abrirBusca: () => void;
  abrirAcao: (acao: AcaoRapida) => void;
};

export const ShellContext = createContext<Shell>({
  papel: "GARCOM",
  demo: false,
  abrirBusca: () => {},
  abrirAcao: () => {},
});

/** Acesso às ações globais do app (busca e cadastros rápidos) de qualquer tela. */
export const useShell = () => useContext(ShellContext);
