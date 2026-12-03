"use client";

import { useEffect } from "react";
import { Printer, X } from "lucide-react";

/** Barra da página de impressão (some no papel) e impressão automática ao abrir. */
export function AcoesImpressao() {
  useEffect(() => {
    // Pequena espera para a fonte carregar antes de abrir a janela de impressão.
    const t = setTimeout(() => window.print(), 400);
    return () => clearTimeout(t);
  }, []);

  const botao = "inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-[13px] font-medium [&_svg]:size-4";
  return (
    <div className="sticky top-0 flex justify-center gap-2 border-b border-zinc-200 bg-white/90 p-3 backdrop-blur print:hidden">
      <button type="button" onClick={() => window.print()} className={`${botao} bg-zinc-900 text-white hover:bg-zinc-800`}>
        <Printer /> Imprimir
      </button>
      <button
        type="button"
        onClick={() => window.close()}
        className={`${botao} border border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50`}
      >
        <X /> Fechar
      </button>
    </div>
  );
}
