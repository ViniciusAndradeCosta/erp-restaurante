import { AcoesImpressao } from "./impressao";

/** Página no formato de bobina térmica de 80 mm (conta, via da cozinha, via do entregador). */
export function Bobina({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-dvh bg-white text-black print:min-h-0">
      <style>{"@page { size: 80mm auto; margin: 3mm; } @media print { html, body { background: #fff !important; } }"}</style>
      <AcoesImpressao />
      <article className="mx-auto w-[72mm] py-6 font-mono text-[12px] leading-snug print:py-0">{children}</article>
    </main>
  );
}

export function Divisor() {
  return <hr className="my-2 border-0 border-t border-dashed border-black" />;
}

export function Linha({ rotulo, valor, forte }: { rotulo: React.ReactNode; valor: React.ReactNode; forte?: boolean }) {
  return (
    <p className={`flex justify-between gap-2 ${forte ? "text-[14px] font-bold" : ""}`}>
      <span>{rotulo}</span>
      <span className="text-right whitespace-nowrap">{valor}</span>
    </p>
  );
}
