"use client";

import { useMemo, useState, useTransition } from "react";
import { Ellipsis, Package, PackagePlus, Pencil, Plus, Scale, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useRecurso } from "@/components/layout/shell-context";
import { useConfirmar } from "@/components/providers/providers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Campo } from "@/components/ui/campo";
import { Segmentado } from "@/components/ui/controles";
import { Dialog, SheetBody, SheetContent, SheetFooter, SheetHeader } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/feedback";
import { Input, Select } from "@/components/ui/input";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@/components/ui/menu";
import { TBody, TD, TH, THead, TR, Tabela } from "@/components/ui/tabela";
import { formData, useAcao } from "@/hooks/use-acao";
import { numero } from "@/lib/formato";
import { cn, contem } from "@/lib/utils";
import { excluirInsumo, salvarInsumo } from "../actions";
import type { InsumoListado } from "../queries";
import { NIVEL_ESTOQUE, UNIDADES, custoParaTexto, custoPorUnidade, qtd, textoCobertura, type NivelEstoque } from "../regras";
import { MedidorEstoque } from "./medidor-estoque";
import { MovimentoEstoqueDialog } from "./movimento-dialog";

type Filtro = "todos" | "alerta" | NivelEstoque;

export function ListaEstoque({ insumos }: { insumos: InsumoListado[] }) {
  const confirmar = useConfirmar();
  // Consumo e cobertura vêm das vendas × ficha técnica: sem a ficha no plano, essas colunas saem.
  const comFicha = useRecurso("ficha_tecnica").liberado;
  // O custo dos insumos é a base do lucro por prato (recurso do plano).
  const comCusto = useRecurso("lucro_prato").liberado;
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<Filtro>(insumos.some((i) => i.nivel !== "ok") ? "alerta" : "todos");
  const [movimento, setMovimento] = useState<{ insumo: InsumoListado; tipo: "ENTRADA" | "AJUSTE" } | null>(null);
  const [edicao, setEdicao] = useState<InsumoListado | "novo" | null>(null);
  const [, iniciar] = useTransition();

  const visiveis = useMemo(
    () =>
      insumos
        .filter((i) => contem(i.nome, busca))
        .filter((i) => (filtro === "todos" ? true : filtro === "alerta" ? i.nivel !== "ok" : i.nivel === filtro))
        .sort((a, b) => NIVEL_ESTOQUE[a.nivel].ordem - NIVEL_ESTOQUE[b.nivel].ordem || a.nome.localeCompare(b.nome)),
    [insumos, busca, filtro],
  );
  const alerta = insumos.filter((i) => i.nivel !== "ok").length;

  async function excluir(i: InsumoListado) {
    const ok = await confirmar({
      titulo: `Excluir ${i.nome}?`,
      descricao: i.produtos.length
        ? `Ele será removido da ficha técnica de ${i.produtos.length} produto(s): ${i.produtos.map((p) => p.nome).join(", ")}.`
        : comFicha
          ? "O insumo não está em nenhuma ficha técnica."
          : "Esta ação não pode ser desfeita.",
      confirmar: "Excluir insumo",
      perigo: true,
    });
    if (!ok) return;
    iniciar(async () => {
      const r = await excluirInsumo(formData({ id: i.id }));
      if (r.ok) toast.success(r.mensagem);
      else toast.error(r.erro);
    });
  }

  return (
    <>
      {insumos.length === 0 ? (
        <div className="rounded-xl border border-dashed bg-card">
          <EmptyState
            icone={<Package />}
            titulo={comFicha ? "Controle o estoque pela ficha técnica" : "Controle o estoque dos insumos"}
            descricao={
              comFicha
                ? "Cadastre os insumos (muçarela, farinha, carnes…) e ligue-os aos produtos. A cada venda paga, o estoque baixa sozinho e você recebe alertas antes de faltar."
                : "Cadastre os insumos (muçarela, farinha, carnes…) com o estoque mínimo de cada um. Registre as entradas e o inventário, e receba alertas antes de faltar."
            }
          >
            <Button onClick={() => setEdicao("novo")}>
              <Plus /> Cadastrar primeiro insumo
            </Button>
          </EmptyState>
        </div>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <Segmentado
              rotulo="Situação"
              valor={filtro}
              aoMudar={setFiltro}
              opcoes={[
                { valor: "alerta", rotulo: "Precisa de atenção", contagem: alerta },
                { valor: "todos", rotulo: "Todos", contagem: insumos.length },
              ]}
            />
            <Input
              wrapperClassName="w-full sm:ml-auto sm:w-64"
              icone={<Search />}
              placeholder="Buscar insumo"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              aria-label="Buscar insumo"
            />
            <Button onClick={() => setEdicao("novo")}>
              <Plus /> Novo insumo
            </Button>
          </div>

          <div className="overflow-hidden rounded-xl border bg-card shadow-card">
            {visiveis.length === 0 ? (
              <EmptyState compacto icone={<Package />} titulo="Tudo em dia por aqui" descricao="Nenhum insumo nesta situação." />
            ) : (
              <Tabela>
                <THead>
                  <tr>
                    <TH>Insumo</TH>
                    <TH className="w-56">Nível</TH>
                    <TH className="text-right">Em estoque</TH>
                    <TH className="text-right">Mínimo</TH>
                    {comCusto && <TH className="text-right">Custo</TH>}
                    {comFicha && <TH className="text-right">Consumo/dia</TH>}
                    {comFicha && <TH>Cobertura</TH>}
                    <TH className="w-px" />
                  </tr>
                </THead>
                <TBody>
                  {visiveis.map((i) => (
                    <TR key={i.id}>
                      <TD>
                        <p className="font-medium">{i.nome}</p>
                        {comFicha && (
                          <p className="truncate text-xs text-muted-foreground">
                            {i.produtos.length
                              ? `Usado em ${i.produtos
                                  .slice(0, 2)
                                  .map((p) => p.nome)
                                  .join(", ")}${i.produtos.length > 2 ? ` +${i.produtos.length - 2}` : ""}`
                              : "Fora das fichas técnicas"}
                          </p>
                        )}
                      </TD>
                      <TD>
                        <div className="flex items-center gap-2.5">
                          <MedidorEstoque quantidade={i.quantidade} minimo={i.minimo} nivel={i.nivel} className="w-24" />
                          <Badge tom={NIVEL_ESTOQUE[i.nivel].tom} ponto>
                            {NIVEL_ESTOQUE[i.nivel].rotulo}
                          </Badge>
                        </div>
                      </TD>
                      <TD className={cn("text-right font-medium tabular-nums", i.quantidade <= 0 && "text-danger")}>{qtd(i.quantidade, i.unidade)}</TD>
                      <TD className="text-right text-muted-foreground tabular-nums">{qtd(i.minimo, i.unidade)}</TD>
                      {comCusto && (
                        <TD className="text-right whitespace-nowrap tabular-nums">
                          {i.custo !== null ? (
                            custoPorUnidade(i.custo, i.unidade)
                          ) : (
                            <button
                              type="button"
                              onClick={() => setEdicao(i)}
                              className="text-xs font-medium text-warning-soft-foreground hover:underline"
                            >
                              Definir custo
                            </button>
                          )}
                        </TD>
                      )}
                      {comFicha && (
                        <TD className="text-right text-muted-foreground tabular-nums">
                          {i.consumoDia ? `${numero(i.consumoDia, i.unidade === "un" ? 1 : 2)} ${i.unidade}` : "—"}
                        </TD>
                      )}
                      {comFicha && (
                        <TD className={cn("whitespace-nowrap", i.cobertura !== null && i.cobertura < 2 ? "font-medium text-danger" : "text-muted-foreground")}>
                          {textoCobertura(i.cobertura)}
                        </TD>
                      )}
                      <TD>
                        <div className="flex items-center justify-end gap-1">
                          <Button tamanho="xs" variante="secondary" onClick={() => setMovimento({ insumo: i, tipo: "ENTRADA" })}>
                            <PackagePlus className="size-3.5" /> Entrada
                          </Button>
                          <Menu>
                            <MenuTrigger asChild>
                              <Button tamanho="icon-xs" variante="ghost" aria-label={`Mais ações para ${i.nome}`}>
                                <Ellipsis />
                              </Button>
                            </MenuTrigger>
                            <MenuContent>
                              <MenuItem onSelect={() => setMovimento({ insumo: i, tipo: "AJUSTE" })}>
                                <Scale /> Ajustar inventário
                              </MenuItem>
                              <MenuItem onSelect={() => setEdicao(i)}>
                                <Pencil /> Editar insumo
                              </MenuItem>
                              <MenuSeparator />
                              <MenuItem tom="danger" onSelect={() => excluir(i)}>
                                <Trash2 /> Excluir
                              </MenuItem>
                            </MenuContent>
                          </Menu>
                        </div>
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Tabela>
            )}
          </div>
        </>
      )}

      <MovimentoEstoqueDialog
        aberto={Boolean(movimento)}
        aoMudar={(v) => !v && setMovimento(null)}
        insumo={movimento?.insumo}
        tipoInicial={movimento?.tipo}
      />
      <InsumoSheet insumo={edicao} aoFechar={() => setEdicao(null)} />
    </>
  );
}

function InsumoSheet({ insumo, aoFechar }: { insumo: InsumoListado | "novo" | null; aoFechar: () => void }) {
  return (
    <Dialog open={Boolean(insumo)} onOpenChange={(v) => !v && aoFechar()}>
      <SheetContent>
        <FormInsumo key={insumo === "novo" ? "novo" : insumo?.id} insumo={insumo === "novo" ? null : insumo} fechar={aoFechar} />
      </SheetContent>
    </Dialog>
  );
}

function FormInsumo({ insumo, fechar }: { insumo: InsumoListado | null; fechar: () => void }) {
  const [unidade, setUnidade] = useState(insumo?.unidade ?? "kg");
  const comFicha = useRecurso("ficha_tecnica").liberado;
  const comCusto = useRecurso("lucro_prato").liberado;
  const { onSubmit, pendente, erros, limparErro } = useAcao(salvarInsumo, { aoSucesso: fechar });
  return (
    <form onSubmit={onSubmit} className="flex h-full flex-col" noValidate>
      <SheetHeader
        icone={<Package />}
        titulo={insumo ? `Editar ${insumo.nome}` : "Novo insumo"}
        descricao={comFicha ? "Matéria-prima controlada pela ficha técnica" : "Matéria-prima com estoque mínimo e alertas"}
      />
      <SheetBody className="grid content-start gap-4">
        {insumo && <input type="hidden" name="id" value={insumo.id} />}
        <Campo rotulo="Nome" htmlFor="nome-insumo" erro={erros.nome}>
          <Input
            id="nome-insumo"
            name="nome"
            defaultValue={insumo?.nome}
            placeholder="Ex.: Muçarela"
            invalido={Boolean(erros.nome)}
            onChange={() => limparErro("nome")}
            autoFocus
          />
        </Campo>
        <Campo rotulo="Unidade de medida" htmlFor="unidade" erro={erros.unidade}>
          <Select id="unidade" name="unidade" value={unidade} onChange={(e) => setUnidade(e.target.value)}>
            {UNIDADES.map((u) => (
              <option key={u} value={u}>
                {{ kg: "Quilo (kg)", g: "Grama (g)", l: "Litro (l)", ml: "Mililitro (ml)", un: "Unidade (un)" }[u]}
              </option>
            ))}
          </Select>
        </Campo>
        <div className="grid gap-4 sm:grid-cols-2">
          {!insumo && (
            <Campo rotulo="Quantidade atual" htmlFor="quantidade" erro={erros.quantidade} dica="O que há no estoque hoje.">
              <Input
                id="quantidade"
                name="quantidade"
                inputMode="decimal"
                placeholder="0"
                className="tabular-nums"
                sufixo={<span className="mr-2 text-xs text-muted-foreground">{unidade}</span>}
                invalido={Boolean(erros.quantidade)}
              />
            </Campo>
          )}
          <Campo rotulo="Estoque mínimo" htmlFor="estoqueMinimo" erro={erros.estoqueMinimo} dica="Abaixo disso, você recebe alerta.">
            <Input
              id="estoqueMinimo"
              name="estoqueMinimo"
              inputMode="decimal"
              defaultValue={insumo ? String(insumo.minimo).replace(".", ",") : ""}
              placeholder="0"
              className="tabular-nums"
              sufixo={<span className="mr-2 text-xs text-muted-foreground">{unidade}</span>}
              invalido={Boolean(erros.estoqueMinimo)}
            />
          </Campo>
        </div>
        {comCusto && (
          <Campo
            rotulo={`Custo por ${unidade}`}
            htmlFor="custo"
            erro={erros.custo}
            opcional
            dica="Quanto você paga por 1 unidade de medida. É a base do lucro por prato; as entradas com valor pago atualizam o custo médio."
          >
            <Input
              id="custo"
              name="custo"
              inputMode="decimal"
              autoComplete="off"
              icone={<span className="text-xs font-medium">R$</span>}
              defaultValue={insumo?.custo != null ? custoParaTexto(insumo.custo) : ""}
              placeholder="0,00"
              className="tabular-nums"
              sufixo={<span className="mr-2 text-xs text-muted-foreground">/{unidade}</span>}
              invalido={Boolean(erros.custo)}
              onChange={() => limparErro("custo")}
            />
          </Campo>
        )}
        {insumo && (
          <p className="text-xs text-muted-foreground">Para mudar a quantidade em estoque, use “Entrada” ou “Ajustar inventário”.</p>
        )}
      </SheetBody>
      <SheetFooter>
        <Button type="button" variante="secondary" onClick={fechar}>
          Cancelar
        </Button>
        <Button type="submit" carregando={pendente}>
          {insumo ? "Salvar alterações" : "Cadastrar insumo"}
        </Button>
      </SheetFooter>
    </form>
  );
}
