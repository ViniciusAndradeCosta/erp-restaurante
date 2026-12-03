"use client";

import { useState } from "react";
import { ArrowRightLeft, Merge } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Campo } from "@/components/ui/campo";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/feedback";
import { Input } from "@/components/ui/input";
import { formData, useAcao } from "@/hooks/use-acao";
import { useOpcoes } from "@/hooks/use-opcoes";
import { cn } from "@/lib/utils";
import { opcoesMesas, transferirMesa } from "@/modules/vendas/actions";

export function TransferirMesaDialog({
  aberto,
  aoMudar,
  pedidoId,
  mesaAtual,
}: {
  aberto: boolean;
  aoMudar: (v: boolean) => void;
  pedidoId: string;
  mesaAtual: number | null;
}) {
  const { dados, carregando } = useOpcoes(opcoesMesas, aberto);
  const [texto, setTexto] = useState("");
  const { executar, pendente } = useAcao(transferirMesa, {
    aoSucesso: () => {
      aoMudar(false);
      setTexto("");
    },
  });

  const numero = Math.floor(Number(texto));
  const valido = numero > 0 && numero <= 9999 && numero !== mesaAtual;
  const destino = dados?.find((m) => m.numero === numero);
  const ocupada = destino?.ocupada && destino.ocupada.pedidoId !== pedidoId ? destino.ocupada : null;
  const opcoes = (dados ?? []).filter((m) => m.numero !== mesaAtual);

  function confirmar(e: React.FormEvent) {
    e.preventDefault();
    if (!valido) return;
    void executar(formData({ pedidoId, numero, juntar: ocupada ? 1 : null }));
  }

  return (
    <Dialog
      open={aberto}
      onOpenChange={(v) => {
        aoMudar(v);
        if (!v) setTexto("");
      }}
    >
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ArrowRightLeft className="size-4 text-primary" /> Transferir mesa
          </DialogTitle>
          <DialogDescription>
            {mesaAtual ? `A comanda sai da mesa ${mesaAtual}. ` : ""}Escolha uma mesa livre ou junte com a comanda de
            outra mesa.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={confirmar} className="grid gap-4">
          {carregando && !dados ? (
            <div className="grid grid-cols-6 gap-1.5">
              {Array.from({ length: 12 }, (_, i) => (
                <Skeleton key={i} className="h-11 rounded-lg" />
              ))}
            </div>
          ) : opcoes.length > 0 ? (
            <div className="grid max-h-56 grid-cols-5 gap-1.5 overflow-y-auto p-0.5 sm:grid-cols-6" role="radiogroup" aria-label="Mesa de destino">
              {opcoes.map((m) => {
                const ativa = m.numero === numero;
                return (
                  <button
                    key={m.numero}
                    type="button"
                    role="radio"
                    aria-checked={ativa}
                    onClick={() => setTexto(String(m.numero))}
                    title={m.ocupada ? `Mesa ${m.numero} · comanda #${m.ocupada.pedidoNumero}` : `Mesa ${m.numero} livre`}
                    className={cn(
                      "flex h-11 flex-col items-center justify-center rounded-lg border text-[13px] font-semibold tabular-nums transition-all",
                      m.ocupada ? "border-dashed text-muted-foreground" : "hover:border-success/60",
                      ativa && "border-solid border-primary bg-primary-soft text-primary-soft-foreground ring-1 ring-primary",
                    )}
                  >
                    {m.numero}
                    <span className={cn("text-[10px] font-normal", m.ocupada ? "" : "text-success-soft-foreground")}>
                      {m.ocupada ? `#${m.ocupada.pedidoNumero}` : "livre"}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : null}

          <Campo rotulo="Número da mesa" htmlFor="mesa-destino" dica="Uma mesa que não está no mapa é adicionada a ele.">
            <Input
              id="mesa-destino"
              type="number"
              inputMode="numeric"
              min={1}
              max={9999}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder="Ex.: 8"
              invalido={texto !== "" && numero === mesaAtual}
            />
          </Campo>

          {ocupada && (
            <p className="rounded-lg border border-warning/30 bg-warning-soft px-3 py-2.5 text-[13px] text-warning-soft-foreground">
              A mesa {numero} já está com a comanda <strong>#{ocupada.pedidoNumero}</strong>. Os itens e pagamentos desta
              comanda passam para ela e as duas viram uma só.
            </p>
          )}

          <DialogFooter className="mt-0">
            <Button type="button" variante="secondary" onClick={() => aoMudar(false)}>
              Voltar
            </Button>
            <Button type="submit" carregando={pendente} disabled={!valido}>
              {ocupada ? (
                <>
                  <Merge /> Juntar com a #{ocupada.pedidoNumero}
                </>
              ) : valido ? (
                `Levar para a mesa ${numero}`
              ) : (
                "Escolha a mesa"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
