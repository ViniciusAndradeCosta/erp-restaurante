"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Armchair, Bike, ClipboardPlus, Store, TriangleAlert, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Campo } from "@/components/ui/campo";
import { Segmentado } from "@/components/ui/controles";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useAcao } from "@/hooks/use-acao";
import { useOpcoes } from "@/hooks/use-opcoes";
import { cn, contem } from "@/lib/utils";
import { abrirPedido, opcoesNovoPedido } from "../actions";

type Tipo = "MESA" | "BALCAO" | "DELIVERY";

/** Abertura de pedido sem sair da tela atual (Ctrl+K, tecla P ou botão "Novo"). */
export function NovoPedidoDialog({ aberto, aoMudar }: { aberto: boolean; aoMudar: (v: boolean) => void }) {
  const router = useRouter();
  const [tipo, setTipo] = useState<Tipo>("MESA");
  const [mesa, setMesa] = useState("");
  const [cliente, setCliente] = useState("");
  const [clienteId, setClienteId] = useState("");
  const [sugestoes, setSugestoes] = useState(false);
  const { dados } = useOpcoes(opcoesNovoPedido, aberto);
  const { onSubmit, pendente, erros, limparErro } = useAcao(abrirPedido, {
    aoSucesso: (d) => {
      aoMudar(false);
      if (d) router.push(`/app/pedidos/${d.id}`);
    },
  });

  const ocupada = dados?.mesasOcupadas.find((m) => String(m.mesa) === mesa.trim());
  const filtrados = useMemo(
    () => (dados?.clientes ?? []).filter((c) => contem(c.nome, cliente) || contem(c.telefone, cliente)).slice(0, 6),
    [dados, cliente],
  );

  function mudarAberto(v: boolean) {
    if (!v) {
      setMesa("");
      setCliente("");
      setClienteId("");
    }
    aoMudar(v);
  }

  return (
    <Dialog open={aberto} onOpenChange={mudarAberto}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ClipboardPlus className="size-4 text-primary" /> Novo pedido
          </DialogTitle>
          <DialogDescription>Escolha a origem. Você adiciona os itens na próxima tela.</DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="grid gap-4">
          <input type="hidden" name="tipo" value={tipo} />
          <Segmentado
            rotulo="Tipo de pedido"
            valor={tipo}
            aoMudar={setTipo}
            className="w-full [&>button]:flex-1 [&>button]:justify-center"
            opcoes={[
              { valor: "MESA", rotulo: "Mesa", icone: <Armchair /> },
              { valor: "BALCAO", rotulo: "Balcão", icone: <Store /> },
              { valor: "DELIVERY", rotulo: "Delivery", icone: <Bike /> },
            ]}
          />

          {tipo === "MESA" ? (
            <Campo rotulo="Número da mesa" htmlFor="mesa" erro={erros.mesa}>
              <Input
                id="mesa"
                name="mesa"
                type="number"
                min={1}
                inputMode="numeric"
                placeholder="Ex.: 7"
                value={mesa}
                onChange={(e) => {
                  setMesa(e.target.value);
                  limparErro("mesa");
                }}
                invalido={Boolean(erros.mesa)}
                autoFocus
              />
              {ocupada && (
                <div className="flex items-center gap-2 rounded-lg border border-warning/30 bg-warning-soft px-3 py-2 text-xs text-warning-soft-foreground">
                  <TriangleAlert className="size-3.5 shrink-0" />
                  <span className="flex-1">Mesa {ocupada.mesa} já tem o pedido #{ocupada.pedidoNumero} em aberto.</span>
                  <Link
                    href={`/app/pedidos/${ocupada.pedidoId}`}
                    onClick={() => mudarAberto(false)}
                    className="font-semibold underline-offset-2 hover:underline"
                  >
                    Abrir
                  </Link>
                </div>
              )}
              {dados && dados.mesasOcupadas.length > 0 && !ocupada && (
                <p className="text-xs text-muted-foreground">
                  Ocupadas: {dados.mesasOcupadas.map((m) => m.mesa).sort((a, b) => a - b).join(", ")}
                </p>
              )}
            </Campo>
          ) : (
            <Campo rotulo="Cliente" htmlFor="cliente" opcional dica="Busque um cliente cadastrado ou digite um nome.">
              <input type="hidden" name="clienteId" value={clienteId} />
              <div className="relative">
                <Input
                  id="cliente"
                  name="cliente"
                  placeholder="Nome ou telefone"
                  autoComplete="off"
                  icone={<UserRound />}
                  value={cliente}
                  onChange={(e) => {
                    setCliente(e.target.value);
                    setClienteId("");
                    setSugestoes(true);
                  }}
                  onFocus={() => setSugestoes(true)}
                  onBlur={() => setTimeout(() => setSugestoes(false), 150)}
                  autoFocus
                />
                {sugestoes && cliente && !clienteId && filtrados.length > 0 && (
                  <ul className="absolute inset-x-0 top-full z-10 mt-1 overflow-hidden rounded-lg border bg-popover p-1 shadow-pop animate-pop-in">
                    {filtrados.map((c) => (
                      <li key={c.id}>
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => {
                            setCliente(c.nome);
                            setClienteId(c.id);
                            setSugestoes(false);
                          }}
                          className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-[13px] hover:bg-accent"
                        >
                          <span className="truncate">{c.nome}</span>
                          <span className="text-xs text-muted-foreground tabular-nums">{c.telefone}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              {clienteId && <p className={cn("text-xs text-success")}>Cliente cadastrado vinculado ao pedido.</p>}
            </Campo>
          )}

          <DialogFooter className="mt-2">
            <Button type="button" variante="secondary" onClick={() => mudarAberto(false)}>
              Cancelar
            </Button>
            <Button type="submit" carregando={pendente}>
              Abrir pedido
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
