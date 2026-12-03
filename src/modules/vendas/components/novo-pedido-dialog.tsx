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
            <div className="grid gap-3">
              <div className="grid grid-cols-[minmax(0,1fr)_7rem] gap-3">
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
                </Campo>
                <Campo rotulo="Pessoas" htmlFor="pessoas">
                  <Input id="pessoas" name="pessoas" type="number" min={1} max={99} inputMode="numeric" placeholder="–" />
                </Campo>
              </div>
              {ocupada && (
                <div className="flex items-center gap-2 rounded-lg border border-warning/30 bg-warning-soft px-3 py-2 text-xs text-warning-soft-foreground">
                  <TriangleAlert className="size-3.5 shrink-0" />
                  <span className="flex-1">Mesa {ocupada.mesa} já tem a comanda #{ocupada.pedidoNumero} aberta.</span>
                  <Link
                    href={`/app/pedidos/${ocupada.pedidoId}`}
                    onClick={() => mudarAberto(false)}
                    className="font-semibold underline-offset-2 hover:underline"
                  >
                    Abrir
                  </Link>
                </div>
              )}
              {dados && dados.mesasLivres.length > 0 && !ocupada && (
                <div className="grid gap-1.5">
                  <p className="flex items-center justify-between text-xs text-muted-foreground">
                    Mesas livres
                    <Link href="/app/mesas" onClick={() => mudarAberto(false)} className="font-medium text-primary hover:underline">
                      Ver mapa de mesas
                    </Link>
                  </p>
                  <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Mesas livres">
                    {dados.mesasLivres.slice(0, 30).map((n) => {
                      const ativa = String(n) === mesa.trim();
                      return (
                        <button
                          key={n}
                          type="button"
                          role="radio"
                          aria-checked={ativa}
                          onClick={() => {
                            setMesa(String(n));
                            limparErro("mesa");
                          }}
                          className={cn(
                            "h-7 min-w-9 rounded-md border px-2 text-xs font-medium tabular-nums transition-colors",
                            ativa
                              ? "border-primary bg-primary-soft text-primary-soft-foreground"
                              : "text-muted-foreground hover:border-primary/40 hover:text-foreground",
                          )}
                        >
                          {n}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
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
