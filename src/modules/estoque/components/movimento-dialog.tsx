"use client";

import { useState } from "react";
import Link from "next/link";
import { PackagePlus, Scale } from "lucide-react";
import { useRecurso } from "@/components/layout/shell-context";
import { Button } from "@/components/ui/button";
import { Campo } from "@/components/ui/campo";
import { Segmentado } from "@/components/ui/controles";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input, InputDinheiro, Select } from "@/components/ui/input";
import { useAcao } from "@/hooks/use-acao";
import { useOpcoes } from "@/hooks/use-opcoes";
import { movimentarEstoque, opcoesInsumos } from "../actions";
import { custoPorUnidade, qtd } from "../regras";

type Insumo = { id: string; nome: string; unidade: string; quantidade: number; custo?: number | null };

/** Entrada de mercadoria ou ajuste de inventário, de qualquer tela. */
export function MovimentoEstoqueDialog({
  aberto,
  aoMudar,
  insumo,
  tipoInicial = "ENTRADA",
}: {
  aberto: boolean;
  aoMudar: (v: boolean) => void;
  insumo?: Insumo | null;
  tipoInicial?: "ENTRADA" | "AJUSTE";
}) {
  return (
    <Dialog open={aberto} onOpenChange={aoMudar}>
      <DialogContent className="max-w-sm">
        <Formulario key={`${insumo?.id ?? "livre"}-${tipoInicial}`} insumo={insumo ?? null} tipoInicial={tipoInicial} fechar={() => aoMudar(false)} />
      </DialogContent>
    </Dialog>
  );
}

function Formulario({ insumo, tipoInicial, fechar }: { insumo: Insumo | null; tipoInicial: "ENTRADA" | "AJUSTE"; fechar: () => void }) {
  const [tipo, setTipo] = useState(tipoInicial);
  const [insumoId, setInsumoId] = useState(insumo?.id ?? "");
  const { dados: insumos, carregando } = useOpcoes(opcoesInsumos, !insumo);
  const { onSubmit, pendente, erros } = useAcao(movimentarEstoque, { aoSucesso: fechar });
  const comCusto = useRecurso("lucro_prato").liberado;
  const atual = insumo ?? insumos?.find((i) => i.id === insumoId) ?? null;

  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          {tipo === "ENTRADA" ? <PackagePlus className="size-4 text-primary" /> : <Scale className="size-4 text-primary" />}
          {tipo === "ENTRADA" ? "Entrada de estoque" : "Ajuste de inventário"}
        </DialogTitle>
        <DialogDescription>
          {tipo === "ENTRADA" ? "Some a quantidade que chegou do fornecedor." : "Informe a quantidade contada na prateleira."}
        </DialogDescription>
      </DialogHeader>
      <form onSubmit={onSubmit} className="grid gap-4">
        <input type="hidden" name="tipo" value={tipo} />
        <Segmentado
          rotulo="Tipo de movimento"
          valor={tipo}
          aoMudar={setTipo}
          className="w-full [&>button]:flex-1 [&>button]:justify-center"
          opcoes={[
            { valor: "ENTRADA", rotulo: "Entrada" },
            { valor: "AJUSTE", rotulo: "Ajuste" },
          ]}
        />
        {insumo ? (
          <input type="hidden" name="insumoId" value={insumo.id} />
        ) : (
          <Campo rotulo="Insumo" htmlFor="insumoId" erro={erros.insumoId}>
            {insumos && insumos.length === 0 ? (
              <p className="text-[13px] text-muted-foreground">
                Nenhum insumo cadastrado.{" "}
                <Link href="/app/estoque" onClick={fechar} className="font-medium text-primary hover:underline">
                  Cadastrar insumos
                </Link>
              </p>
            ) : (
              <Select id="insumoId" name="insumoId" value={insumoId} onChange={(e) => setInsumoId(e.target.value)} disabled={carregando}>
                <option value="">{carregando ? "Carregando…" : "Escolha o insumo"}</option>
                {insumos?.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.nome} ({qtd(i.quantidade, i.unidade)})
                  </option>
                ))}
              </Select>
            )}
          </Campo>
        )}
        {atual && (
          <p className="rounded-lg bg-muted/60 px-3 py-2 text-[13px]">
            <span className="text-muted-foreground">Estoque atual de {atual.nome}: </span>
            <strong className="tabular-nums">{qtd(atual.quantidade, atual.unidade)}</strong>
            {comCusto && atual.custo != null && (
              <span className="block text-xs text-muted-foreground tabular-nums">
                Custo médio: {custoPorUnidade(atual.custo, atual.unidade)}
              </span>
            )}
          </p>
        )}
        <Campo rotulo={tipo === "ENTRADA" ? "Quantidade recebida" : "Quantidade contada"} htmlFor="quantidade-mov" erro={erros.quantidade}>
          <Input
            id="quantidade-mov"
            name="quantidade"
            inputMode="decimal"
            placeholder="0"
            autoFocus={Boolean(insumo)}
            className="tabular-nums"
            sufixo={<span className="mr-2 text-xs text-muted-foreground">{atual?.unidade}</span>}
            invalido={Boolean(erros.quantidade)}
          />
        </Campo>
        {comCusto && tipo === "ENTRADA" && (
          <Campo
            rotulo="Valor pago"
            htmlFor="valor-pago"
            erro={erros.valorPago}
            opcional
            dica="Total da nota para essa quantidade. Atualiza o custo médio e o lucro por prato."
          >
            <InputDinheiro id="valor-pago" name="valorPago" placeholder="0,00" invalido={Boolean(erros.valorPago)} />
          </Campo>
        )}
        <DialogFooter className="mt-0">
          <Button type="submit" carregando={pendente} className="w-full">
            {tipo === "ENTRADA" ? "Registrar entrada" : "Salvar ajuste"}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}
