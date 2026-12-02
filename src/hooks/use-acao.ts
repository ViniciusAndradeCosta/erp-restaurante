"use client";

import { useCallback, useState, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import { toast } from "sonner";
import type { Resultado } from "@/lib/resultado";

type Opcoes<T> = {
  aoSucesso?: (dados: T | undefined) => void;
  /** Não mostra o toast de sucesso (a própria tela já dá o feedback). */
  silencioso?: boolean;
  /** Não mostra toast de erro (a tela exibe o erro inline). */
  erroInline?: boolean;
};

/**
 * Executa uma Server Action com estado de carregamento, toasts e erros por campo.
 * Usa onSubmit (e não <form action>) para o React 19 não limpar o formulário
 * quando a validação falha.
 */
export function useAcao<T = undefined>(acao: (form: FormData) => Promise<Resultado<T>>, opcoes: Opcoes<T> = {}) {
  const [pendente, iniciar] = useTransition();
  const [erros, setErros] = useState<Record<string, string>>({});
  const { aoSucesso, silencioso, erroInline } = opcoes;

  const executar = useCallback(
    (form: FormData) =>
      new Promise<Resultado<T> | undefined>((resolve) => {
        iniciar(async () => {
          try {
            const r = await acao(form);
            if (!r) return resolve(undefined);
            if (r.ok) {
              setErros({});
              if (r.mensagem && !silencioso) toast.success(r.mensagem);
              aoSucesso?.(r.dados);
            } else {
              setErros(r.campos ?? {});
              if (!erroInline) toast.error(r.erro);
            }
            resolve(r);
          } catch (e) {
            // redirect()/notFound() vindos da action seguem para o Next tratar.
            unstable_rethrow(e);
            console.error(e);
            toast.error("Falha de conexão. Verifique a internet e tente novamente.");
            resolve(undefined);
          }
        });
      }),
    [acao, aoSucesso, silencioso, erroInline],
  );

  const onSubmit = useCallback(
    (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      void executar(new FormData(e.currentTarget));
    },
    [executar],
  );

  const limparErro = useCallback((campo: string) => {
    setErros((atual) => {
      if (!atual[campo]) return atual;
      const copia = { ...atual };
      delete copia[campo];
      return copia;
    });
  }, []);

  return { onSubmit, executar, pendente, erros, setErros, limparErro };
}

/** Toasts com "Desfazer" ficam mais tempo na tela: dá tempo de reagir. */
export const DURACAO_DESFAZER = 8000;

/** Monta um FormData a partir de um objeto (para ações disparadas por botões). */
export function formData(valores: Record<string, string | number | boolean | null | undefined>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(valores)) if (v !== null && v !== undefined) f.set(k, String(v));
  return f;
}
