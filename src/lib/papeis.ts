import type { Papel } from "@prisma/client";

/** Grupos de papéis usados em telas e ações (compartilhado entre servidor e cliente). */
export const GESTAO: Papel[] = ["DONO", "GERENTE"];
export const OPERA_CAIXA: Papel[] = ["DONO", "GERENTE", "CAIXA"];
export const ATENDIMENTO: Papel[] = ["DONO", "GERENTE", "CAIXA", "GARCOM"];

export const ROTULO_PAPEL: Record<Papel, string> = {
  SUPERADMIN: "Administrador",
  DONO: "Dono",
  GERENTE: "Gerente",
  CAIXA: "Caixa",
  GARCOM: "Garçom",
  COZINHA: "Cozinha",
};

export const pode = (papel: Papel, grupo: Papel[]) => grupo.includes(papel);
