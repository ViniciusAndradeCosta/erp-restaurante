"use client";

import { useEffect, useState, useTransition } from "react";

/**
 * Carrega opções de formulário (clientes, categorias...) só quando o diálogo
 * abre: o cadastro rápido global não pesa no carregamento das páginas.
 */
export function useOpcoes<T>(carregar: () => Promise<T>, aberto: boolean, iniciais?: T) {
  const [dados, setDados] = useState<T | undefined>(iniciais);
  const [carregando, iniciar] = useTransition();

  useEffect(() => {
    if (!aberto || iniciais) return;
    let ativo = true;
    iniciar(async () => {
      try {
        const d = await carregar();
        if (ativo) setDados(d);
      } catch {
        /* sem opções o formulário continua utilizável */
      }
    });
    return () => {
      ativo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto]);

  return { dados: iniciais ?? dados, carregando };
}
