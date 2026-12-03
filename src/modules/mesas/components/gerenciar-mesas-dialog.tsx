"use client";

import { useId, useState, useTransition } from "react";
import { Armchair, Check, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { useConfirmar } from "@/components/providers/providers";
import { Button } from "@/components/ui/button";
import { Campo } from "@/components/ui/campo";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { formData, useAcao } from "@/hooks/use-acao";
import { plural } from "@/lib/formato";
import { criarMesas, removerMesa, salvarMesa } from "../actions";
import type { MesaMapa } from "../queries";

export function GerenciarMesasDialog({
  aberto,
  aoMudar,
  mesas,
}: {
  aberto: boolean;
  aoMudar: (v: boolean) => void;
  mesas: MesaMapa[];
}) {
  const ativas = mesas.filter((m) => m.ativa);
  const areas = [...new Set(ativas.map((m) => m.area).filter(Boolean))] as string[];
  const maior = ativas.reduce((max, m) => Math.max(max, m.numero), 0);
  const listaAreas = useId();

  return (
    <Dialog open={aberto} onOpenChange={aoMudar}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Armchair className="size-4 text-primary" /> Mesas do salão
          </DialogTitle>
          <DialogDescription>
            Adicione várias de uma vez e separe por área (Salão, Varanda...). Mesas com histórico saem do mapa sem
            apagar os pedidos.
          </DialogDescription>
        </DialogHeader>

        <datalist id={listaAreas}>
          {areas.map((a) => (
            <option key={a} value={a} />
          ))}
        </datalist>

        {/* key: quando as mesas mudam, o formulário sugere a próxima sequência */}
        <FormLote key={`${ativas.length}-${maior}`} mesas={ativas} listaAreas={listaAreas} />

        {ativas.length > 0 && (
          <div className="mt-5 border-t pt-4">
            <p className="mb-2 text-xs font-medium text-muted-foreground">
              {plural(ativas.length, "mesa no mapa", "mesas no mapa")}
            </p>
            <ul className="-mx-2 grid max-h-72 gap-0.5 overflow-y-auto">
              {ativas.map((m) => (
                <LinhaMesa key={m.id} mesa={m} listaAreas={listaAreas} />
              ))}
            </ul>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function FormLote({ mesas, listaAreas }: { mesas: MesaMapa[]; listaAreas: string }) {
  const proxima = mesas.reduce((max, m) => Math.max(max, m.numero), 0) + 1;
  const [de, setDe] = useState(String(proxima));
  const [ate, setAte] = useState(String(mesas.length ? proxima : 10));
  const { onSubmit, pendente, erros, limparErro } = useAcao(criarMesas);
  const qtd = Number(ate) - Number(de) + 1;

  return (
    <form onSubmit={onSubmit} className="rounded-lg border bg-muted/30 p-3.5">
      <p className="mb-3 text-[13px] font-medium">Adicionar mesas</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(2,minmax(0,5rem))_minmax(0,1fr)_minmax(0,5rem)]">
        <Campo rotulo="Da mesa" htmlFor="lote-de" erro={erros.de}>
          <Input
            id="lote-de"
            name="de"
            type="number"
            inputMode="numeric"
            min={1}
            max={9999}
            value={de}
            onChange={(e) => {
              setDe(e.target.value);
              limparErro("de");
            }}
            invalido={Boolean(erros.de)}
            required
          />
        </Campo>
        <Campo rotulo="Até a" htmlFor="lote-ate" erro={erros.ate}>
          <Input
            id="lote-ate"
            name="ate"
            type="number"
            inputMode="numeric"
            min={1}
            max={9999}
            value={ate}
            onChange={(e) => {
              setAte(e.target.value);
              limparErro("ate");
            }}
            invalido={Boolean(erros.ate)}
            required
          />
        </Campo>
        <Campo rotulo="Área" htmlFor="lote-area" opcional erro={erros.area}>
          <Input id="lote-area" name="area" list={listaAreas} placeholder="Ex.: Salão" maxLength={30} />
        </Campo>
        <Campo rotulo="Lugares" htmlFor="lote-lugares" erro={erros.lugares}>
          <Input id="lote-lugares" name="lugares" type="number" inputMode="numeric" min={1} max={30} defaultValue={4} required />
        </Campo>
      </div>
      <div className="mt-3 flex justify-end">
        <Button type="submit" tamanho="sm" carregando={pendente} disabled={!(qtd >= 1)}>
          <Plus /> {qtd > 1 && qtd <= 100 ? `Adicionar ${qtd} mesas` : "Adicionar mesa"}
        </Button>
      </div>
    </form>
  );
}

function LinhaMesa({ mesa: m, listaAreas }: { mesa: MesaMapa; listaAreas: string }) {
  const confirmar = useConfirmar();
  const [editando, setEditando] = useState(false);
  const [removendo, iniciar] = useTransition();
  const { onSubmit, pendente, erros } = useAcao(salvarMesa, { aoSucesso: () => setEditando(false) });

  async function remover() {
    const ok = await confirmar({
      titulo: `Remover a mesa ${m.numero} do mapa?`,
      descricao: "Os pedidos antigos dela continuam nos relatórios. Dá para adicioná-la de novo depois.",
      confirmar: "Remover mesa",
      perigo: true,
    });
    if (!ok) return;
    iniciar(async () => {
      const r = await removerMesa(formData({ id: m.id }));
      if (r.ok) toast.success(r.mensagem);
      else toast.error(r.erro);
    });
  }

  if (editando) {
    return (
      <li className="rounded-lg bg-muted/60 px-2 py-2">
        <form onSubmit={onSubmit} className="flex flex-wrap items-start gap-2">
          <input type="hidden" name="id" value={m.id} />
          <Input
            name="numero"
            type="number"
            inputMode="numeric"
            min={1}
            max={9999}
            defaultValue={m.numero}
            className="h-8"
            wrapperClassName="w-20"
            invalido={Boolean(erros.numero)}
            aria-label="Número da mesa"
            autoFocus
          />
          <Input
            name="area"
            defaultValue={m.area ?? ""}
            list={listaAreas}
            placeholder="Área"
            maxLength={30}
            className="h-8"
            wrapperClassName="min-w-28 flex-1"
            aria-label="Área"
          />
          <Input
            name="lugares"
            type="number"
            inputMode="numeric"
            min={1}
            max={30}
            defaultValue={m.lugares}
            className="h-8"
            wrapperClassName="w-20"
            invalido={Boolean(erros.lugares)}
            aria-label="Lugares"
            sufixo={<span className="text-[11px]">lug.</span>}
          />
          <Button type="submit" tamanho="icon-sm" variante="ghost" carregando={pendente} aria-label="Salvar mesa">
            {!pendente && <Check />}
          </Button>
          <Button type="button" tamanho="icon-sm" variante="ghost" onClick={() => setEditando(false)} aria-label="Cancelar edição">
            <X />
          </Button>
          {(erros.numero || erros.lugares) && (
            <p className="w-full text-xs text-danger" role="alert">
              {erros.numero ?? erros.lugares}
            </p>
          )}
        </form>
      </li>
    );
  }

  return (
    <li className="group flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-muted/60">
      <span className="w-16 text-[13px] font-semibold tabular-nums">Mesa {m.numero}</span>
      <span className="flex-1 truncate text-[13px] text-muted-foreground">{m.area ?? "Sem área"}</span>
      <span className="text-xs text-muted-foreground tabular-nums">{plural(m.lugares, "lugar", "lugares")}</span>
      <Button tamanho="icon-xs" variante="ghost" onClick={() => setEditando(true)} aria-label={`Editar mesa ${m.numero}`}>
        <Pencil />
      </Button>
      <Button
        tamanho="icon-xs"
        variante="danger-ghost"
        onClick={remover}
        disabled={removendo || Boolean(m.comanda)}
        title={m.comanda ? "Mesa ocupada: feche ou transfira a comanda antes" : undefined}
        aria-label={`Remover mesa ${m.numero}`}
      >
        <Trash2 />
      </Button>
    </li>
  );
}
