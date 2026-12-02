import "server-only";
import { Prisma } from "@prisma/client";
import { unstable_rethrow } from "next/navigation";
import type { ZodTypeAny, output } from "zod";
import { falha, type Resultado } from "./resultado";

/** Erro de regra de negócio: a mensagem é segura para mostrar ao usuário. */
export class ErroNegocio extends Error {
  constructor(
    mensagem: string,
    public campos?: Record<string, string>,
  ) {
    super(mensagem);
    this.name = "ErroNegocio";
  }
}

/**
 * Executa a ação convertendo exceções em Resultado amigável.
 * redirect()/notFound() do Next continuam funcionando (são relançados).
 */
export async function executar<T>(fn: () => Promise<Resultado<T>>): Promise<Resultado<T>> {
  try {
    return await fn();
  } catch (e) {
    unstable_rethrow(e);
    if (e instanceof ErroNegocio) return falha(e.message, e.campos);
    if (e instanceof Prisma.PrismaClientKnownRequestError) {
      if (e.code === "P2025") return falha("Registro não encontrado. Atualize a página e tente novamente.");
      if (e.code === "P2002") return falha("Já existe um registro com esses dados.");
      if (e.code === "P2003") return falha("Este registro está em uso e não pode ser removido.");
    }
    console.error("[acao]", e);
    return falha("Não foi possível concluir a operação. Tente novamente em instantes.");
  }
}

/** Valida um FormData com zod e devolve erros por campo. */
export function validar<S extends ZodTypeAny>(schema: S, form: FormData | Record<string, unknown>): output<S> {
  const bruto = form instanceof FormData ? Object.fromEntries(form) : form;
  const r = schema.safeParse(bruto);
  if (r.success) return r.data;
  const campos: Record<string, string> = {};
  for (const issue of r.error.issues) {
    const chave = String(issue.path[0] ?? "");
    if (chave && !campos[chave]) campos[chave] = issue.message;
  }
  throw new ErroNegocio(r.error.issues[0]?.message ?? "Dados inválidos", campos);
}
