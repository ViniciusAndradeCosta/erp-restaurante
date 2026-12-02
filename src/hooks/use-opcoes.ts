"use client";

import { useEffect, useState } from "react";

/**
 * Carrega opções de formulário (clientes, categorias...) só quando o diálogo
 * abre: o cadastro rápido global não pesa no carregamento das páginas.
 */
export function useOpcoes<T>(carregar: () => Promise<T>, aberto: boolean, iniciais?: T) {
  const [dados, setDados] = useState<T | undefined>(iniciais);
  const [carregando, setCarregando] = useState(false);

  useEffect(() => {
    if (!aberto || iniciais) return;
    let ativo = true;
    setCarregando(true);
    carregar()
      .then((d) => ativo && setDados(d))
      .catch(() => {})
      .finally(() => ativo && setCarregando(false));
    return () => {
      ativo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto]);

  return { dados: iniciais ?? dados, carregando };
}
