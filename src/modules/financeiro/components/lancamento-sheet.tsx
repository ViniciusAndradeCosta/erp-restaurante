"use client";

import { useState } from "react";
import { ArrowDownToLine, ArrowUpFromLine, HandCoins } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Campo } from "@/components/ui/campo";
import { Segmentado } from "@/components/ui/controles";
import { Dialog, SheetBody, SheetContent, SheetFooter, SheetHeader } from "@/components/ui/dialog";
import { Checkbox, Input, InputDinheiro, Select, Textarea } from "@/components/ui/input";
import { useAcao } from "@/hooks/use-acao";
import { useOpcoes } from "@/hooks/use-opcoes";
import { chaveDia, somarDiasChave } from "@/lib/datas";
import { centavosParaTexto } from "@/lib/formato";
import { opcoesLancamento, salvarLancamento } from "../actions";
import { CATEGORIAS } from "../regras";

export type LancamentoEdicao = {
  id: string;
  tipo: "PAGAR" | "RECEBER";
  descricao: string;
  categoria: string | null;
  contraparte: string | null;
  clienteId: string | null;
  valorCentavos: number;
  vencimento: string; // AAAA-MM-DD
  pago: boolean;
  observacao: string | null;
};

type Opcoes = Awaited<ReturnType<typeof opcoesLancamento>>;

/** Cadastro/edição de conta a pagar ou a receber numa gaveta lateral. */
export function LancamentoSheet({
  aberto,
  aoMudar,
  lancamento,
  tipoInicial = "PAGAR",
  opcoes,
}: {
  aberto: boolean;
  aoMudar: (v: boolean) => void;
  lancamento?: LancamentoEdicao | null;
  tipoInicial?: "PAGAR" | "RECEBER";
  opcoes?: Opcoes;
}) {
  return (
    <Dialog open={aberto} onOpenChange={aoMudar}>
      <SheetContent>
        {/* O conteúdo só monta com a gaveta aberta (o Radix desmonta ao fechar). */}
        <FormLancamento
          key={lancamento?.id ?? "novo"}
          lancamento={lancamento ?? null}
          tipoInicial={tipoInicial}
          opcoesIniciais={opcoes}
          aoConcluir={() => aoMudar(false)}
        />
      </SheetContent>
    </Dialog>
  );
}

function FormLancamento({
  lancamento,
  tipoInicial,
  opcoesIniciais,
  aoConcluir,
}: {
  lancamento: LancamentoEdicao | null;
  tipoInicial: "PAGAR" | "RECEBER";
  opcoesIniciais?: Opcoes;
  aoConcluir: () => void;
}) {
  const hoje = chaveDia();
  const [tipo, setTipo] = useState<"PAGAR" | "RECEBER">(lancamento?.tipo ?? tipoInicial);
  const [vencimento, setVencimento] = useState(lancamento?.vencimento ?? hoje);
  const { dados } = useOpcoes(opcoesLancamento, true, opcoesIniciais);
  const { onSubmit, pendente, erros, limparErro } = useAcao(salvarLancamento, { aoSucesso: aoConcluir });
  const pagar = tipo === "PAGAR";

  return (
    <form onSubmit={onSubmit} className="flex h-full flex-col" noValidate>
      <SheetHeader
        icone={<HandCoins />}
        titulo={lancamento ? "Editar lançamento" : "Novo lançamento"}
        descricao={pagar ? "Conta a pagar: fornecedores, aluguel, impostos…" : "Conta a receber: repasses, convênios, eventos…"}
      />
      <SheetBody className="grid content-start gap-4">
        {lancamento && <input type="hidden" name="id" value={lancamento.id} />}
        <input type="hidden" name="tipo" value={tipo} />
        <Segmentado
          rotulo="Tipo"
          valor={tipo}
          aoMudar={setTipo}
          className="w-full [&>button]:flex-1 [&>button]:justify-center"
          opcoes={[
            { valor: "PAGAR", rotulo: "A pagar", icone: <ArrowUpFromLine /> },
            { valor: "RECEBER", rotulo: "A receber", icone: <ArrowDownToLine /> },
          ]}
        />
        <Campo rotulo="Descrição" htmlFor="descricao" erro={erros.descricao}>
          <Input
            id="descricao"
            name="descricao"
            defaultValue={lancamento?.descricao}
            placeholder={pagar ? "Ex.: Fornecedor de carnes — NF 1234" : "Ex.: Repasse iFood da semana"}
            invalido={Boolean(erros.descricao)}
            onChange={() => limparErro("descricao")}
            autoFocus
          />
        </Campo>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo="Valor" htmlFor="valor" erro={erros.valor}>
            <InputDinheiro
              id="valor"
              name="valor"
              defaultValue={lancamento ? centavosParaTexto(lancamento.valorCentavos) : ""}
              placeholder="0,00"
              invalido={Boolean(erros.valor)}
              onChange={() => limparErro("valor")}
            />
          </Campo>
          <Campo rotulo="Vencimento" htmlFor="vencimento" erro={erros.vencimento}>
            <Input
              id="vencimento"
              name="vencimento"
              type="date"
              value={vencimento}
              onChange={(e) => setVencimento(e.target.value)}
              invalido={Boolean(erros.vencimento)}
            />
          </Campo>
        </div>
        <div className="-mt-2 flex flex-wrap gap-1.5">
          {[
            ["Hoje", 0],
            ["Amanhã", 1],
            ["+7 dias", 7],
            ["+15 dias", 15],
            ["+30 dias", 30],
          ].map(([r, d]) => (
            <button
              key={r}
              type="button"
              onClick={() => setVencimento(somarDiasChave(hoje, Number(d)))}
              className="rounded-full border px-2.5 py-0.5 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
            >
              {r}
            </button>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo="Categoria" htmlFor="categoria" opcional>
            <Input id="categoria" name="categoria" list={`categorias-${tipo}`} defaultValue={lancamento?.categoria ?? ""} placeholder="Escolha ou digite" />
            <datalist id={`categorias-${tipo}`}>
              {CATEGORIAS[tipo].map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </Campo>
          <Campo rotulo={pagar ? "Fornecedor" : "Pagador"} htmlFor="contraparte" opcional>
            <Input id="contraparte" name="contraparte" defaultValue={lancamento?.contraparte ?? ""} placeholder={pagar ? "Quem recebe" : "Quem paga"} />
          </Campo>
        </div>
        {!pagar && dados && dados.clientes.length > 0 && (
          <Campo rotulo="Vincular a um cliente" htmlFor="clienteId" opcional>
            <Select id="clienteId" name="clienteId" defaultValue={lancamento?.clienteId ?? ""}>
              <option value="">Nenhum</option>
              {dados.clientes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </Select>
          </Campo>
        )}
        {!lancamento && (
          <Campo rotulo="Repetição" htmlFor="repetir" dica="Útil para aluguel, folha e contas fixas.">
            <Select id="repetir" name="repetir" defaultValue="1">
              <option value="1">Não repetir</option>
              {[2, 3, 6, 12].map((n) => (
                <option key={n} value={n}>
                  Mensal por {n} meses
                </option>
              ))}
            </Select>
          </Campo>
        )}
        <Campo rotulo="Observação" htmlFor="observacao" opcional>
          <Textarea id="observacao" name="observacao" rows={2} defaultValue={lancamento?.observacao ?? ""} />
        </Campo>
        <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border bg-muted/40 px-3 py-2.5 text-[13px]">
          <Checkbox name="pago" defaultChecked={lancamento?.pago} />
          {pagar ? "Esta conta já foi paga" : "Este valor já foi recebido"}
        </label>
      </SheetBody>
      <SheetFooter>
        <Button type="button" variante="secondary" onClick={aoConcluir}>
          Cancelar
        </Button>
        <Button type="submit" carregando={pendente}>
          {lancamento ? "Salvar alterações" : "Criar lançamento"}
        </Button>
      </SheetFooter>
    </form>
  );
}
