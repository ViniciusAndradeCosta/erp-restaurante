"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FlaskConical, Lock, Plus, Trash2, UtensilsCrossed } from "lucide-react";
import { toast } from "sonner";
import { useRecurso } from "@/components/layout/shell-context";
import { Button } from "@/components/ui/button";
import { Campo } from "@/components/ui/campo";
import { Segmentado } from "@/components/ui/controles";
import { Dialog, SheetBody, SheetContent, SheetFooter, SheetHeader } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/feedback";
import { Input, InputDinheiro, Select, Textarea } from "@/components/ui/input";
import { useAcao } from "@/hooks/use-acao";
import { useOpcoes } from "@/hooks/use-opcoes";
import { tomSuave } from "@/components/ui/estilos";
import { centavosParaTexto, reais, tentarDecimal } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { ConviteUpgrade } from "@/modules/planos/components/convite-upgrade";
import { opcoesProduto, salvarFichaTecnica, salvarProduto } from "../actions";
import { SITUACAO_MARGEM, cmv, custoDoPrato, pctCmv, situacaoMargem } from "../lucro";

export type ProdutoEdicao = {
  id: string;
  nome: string;
  descricao: string | null;
  preco: number;
  categoriaId: string | null;
  ficha: { insumoId: string; quantidade: number }[];
};

type Opcoes = Awaited<ReturnType<typeof opcoesProduto>>;

/** Cadastro e edição de produto (dados + ficha técnica) numa gaveta lateral. */
export function ProdutoSheet({
  aberto,
  aoMudar,
  produto,
  abaInicial = "dados",
  opcoes,
  metaCmv,
}: {
  aberto: boolean;
  aoMudar: (v: boolean) => void;
  produto?: ProdutoEdicao | null;
  abaInicial?: "dados" | "ficha";
  opcoes?: Opcoes;
  /** Meta de CMV (%): com ela, a ficha técnica mostra custo, CMV e lucro do prato (lucro por prato no plano). */
  metaCmv?: number;
}) {
  return (
    <Dialog open={aberto} onOpenChange={aoMudar}>
      <SheetContent className="sm:max-w-lg">
        <Conteudo
          key={produto?.id ?? "novo"}
          produto={produto ?? null}
          abaInicial={abaInicial}
          opcoesIniciais={opcoes}
          metaCmv={metaCmv}
          fechar={() => aoMudar(false)}
        />
      </SheetContent>
    </Dialog>
  );
}

function Conteudo({
  produto,
  abaInicial,
  opcoesIniciais,
  metaCmv,
  fechar,
}: {
  produto: ProdutoEdicao | null;
  abaInicial: "dados" | "ficha";
  opcoesIniciais?: Opcoes;
  metaCmv?: number;
  fechar: () => void;
}) {
  const router = useRouter();
  const ficha = useRecurso("ficha_tecnica");
  const [aba, setAba] = useState(produto ? abaInicial : "dados");
  const { dados: opcoes } = useOpcoes(opcoesProduto, true, opcoesIniciais);
  const { onSubmit, pendente, erros, limparErro } = useAcao(salvarProduto, {
    silencioso: true,
    aoSucesso: (d) => {
      fechar();
      if (!produto && d && ficha.liberado) {
        toast.success("Produto adicionado ao cardápio", {
          action: { label: "Montar ficha técnica", onClick: () => router.push(`/app/cardapio?produto=${d.id}&aba=ficha`) },
        });
      } else toast.success(produto ? "Produto atualizado" : "Produto adicionado ao cardápio");
    },
  });

  return (
    <div className="flex h-full flex-col">
      <SheetHeader
        icone={<UtensilsCrossed />}
        titulo={produto ? produto.nome : "Novo produto"}
        descricao={produto ? (ficha.liberado ? "Edite os dados e a ficha técnica" : "Edite os dados do produto") : "Aparece na hora para venda nos pedidos"}
      />
      {produto && (
        <div className="border-b px-5 py-2.5">
          <Segmentado
            rotulo="Seção"
            valor={aba}
            aoMudar={setAba}
            opcoes={[
              { valor: "dados", rotulo: "Dados do produto" },
              ficha.liberado
                ? { valor: "ficha", rotulo: "Ficha técnica", contagem: produto.ficha.length }
                : { valor: "ficha", rotulo: "Ficha técnica", icone: <Lock aria-label="Fora do seu plano" /> },
            ]}
          />
        </div>
      )}

      {aba === "dados" ? (
        <form onSubmit={onSubmit} className="flex flex-1 flex-col overflow-hidden" noValidate>
          <SheetBody className="grid content-start gap-4">
            {produto && <input type="hidden" name="id" value={produto.id} />}
            <Campo rotulo="Nome" htmlFor="nome" erro={erros.nome}>
              <Input
                id="nome"
                name="nome"
                defaultValue={produto?.nome}
                placeholder="Ex.: Pizza Margherita"
                invalido={Boolean(erros.nome)}
                onChange={() => limparErro("nome")}
                autoFocus
              />
            </Campo>
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo rotulo="Preço de venda" htmlFor="preco" erro={erros.preco}>
                <InputDinheiro
                  id="preco"
                  name="preco"
                  defaultValue={produto ? centavosParaTexto(produto.preco) : ""}
                  placeholder="0,00"
                  invalido={Boolean(erros.preco)}
                  onChange={() => limparErro("preco")}
                />
              </Campo>
              <Campo rotulo="Categoria" htmlFor="categoriaId" erro={erros.categoriaId}>
                <Select id="categoriaId" name="categoriaId" defaultValue={produto?.categoriaId ?? ""}>
                  <option value="">Sem categoria</option>
                  {opcoes?.categorias.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nome}
                    </option>
                  ))}
                </Select>
              </Campo>
            </div>
            <Campo rotulo="Descrição" htmlFor="descricao" opcional dica="Aparece para a equipe na hora da venda.">
              <Textarea id="descricao" name="descricao" rows={3} defaultValue={produto?.descricao ?? ""} placeholder="Ingredientes, acompanhamentos, tamanho…" />
            </Campo>
            {produto && (
              <p className="text-xs text-muted-foreground">
                Alterar o preço não muda pedidos já lançados: cada item guarda o preço do momento da venda.
              </p>
            )}
          </SheetBody>
          <SheetFooter>
            <Button type="button" variante="secondary" onClick={fechar}>
              Cancelar
            </Button>
            <Button type="submit" carregando={pendente}>
              {produto ? "Salvar alterações" : "Adicionar ao cardápio"}
            </Button>
          </SheetFooter>
        </form>
      ) : !produto ? null : ficha.liberado ? (
        <FichaTecnica produto={produto} insumos={opcoes?.insumos ?? []} metaCmv={metaCmv} fechar={fechar} />
      ) : (
        <SheetBody>
          <ConviteUpgrade recurso="ficha_tecnica" plano={ficha.plano} variante="compacto" aoNavegar={fechar} />
        </SheetBody>
      )}
    </div>
  );
}

function FichaTecnica({
  produto,
  insumos,
  metaCmv,
  fechar,
}: {
  produto: ProdutoEdicao;
  insumos: { id: string; nome: string; unidade: string; custo: number | null }[];
  metaCmv?: number;
  fechar: () => void;
}) {
  const comCusto = metaCmv !== undefined;
  const [linhas, setLinhas] = useState(
    produto.ficha.length
      ? produto.ficha.map((f) => ({ chave: f.insumoId, insumoId: f.insumoId, quantidade: String(f.quantidade).replace(".", ",") }))
      : [{ chave: "nova-0", insumoId: "", quantidade: "" }],
  );
  const { onSubmit, pendente } = useAcao(salvarFichaTecnica, { aoSucesso: fechar });
  const unidade = (id: string) => insumos.find((i) => i.id === id)?.unidade ?? "";
  // Custo ao vivo: quantidade digitada × custo do insumo (R$ por unidade de medida).
  const linhasCusto = linhas
    .filter((l) => l.insumoId)
    .map((l) => {
      const ins = insumos.find((i) => i.id === l.insumoId);
      const q = tentarDecimal(l.quantidade);
      return { chave: l.chave, nome: ins?.nome ?? "", quantidade: q && q > 0 ? q : 0, custo: ins?.custo ?? null };
    });
  const custoLinha = (chave: string) => {
    const l = linhasCusto.find((x) => x.chave === chave);
    return l && l.custo !== null && l.quantidade ? Math.round(l.quantidade * l.custo * 100) : null;
  };

  if (insumos.length === 0) {
    return (
      <SheetBody>
        <EmptyState
          compacto
          icone={<FlaskConical />}
          titulo="Cadastre insumos primeiro"
          descricao="A ficha técnica diz quanto de cada insumo sai do estoque a cada unidade vendida."
        >
          <Button asChild variante="secondary">
            <Link href="/app/estoque" onClick={fechar}>
              Ir para o estoque
            </Link>
          </Button>
        </EmptyState>
      </SheetBody>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-1 flex-col overflow-hidden">
      <input type="hidden" name="produtoId" value={produto.id} />
      <SheetBody className="grid content-start gap-3">
        <p className="text-[13px] text-muted-foreground">
          Quantidade de cada insumo usada em <strong className="font-medium text-foreground">1 unidade</strong> de {produto.nome}. Quando o
          pedido é pago, o estoque baixa automaticamente.
        </p>
        <div className="grid gap-2">
          {linhas.map((l, i) => (
            <div key={l.chave} className="flex items-center gap-2">
              <Select
                name="insumoId"
                value={l.insumoId}
                onChange={(e) => setLinhas((ls) => ls.map((x, j) => (j === i ? { ...x, insumoId: e.target.value } : x)))}
                wrapperClassName="flex-1"
                aria-label="Insumo"
              >
                <option value="">Escolha o insumo</option>
                {insumos.map((ins) => (
                  <option key={ins.id} value={ins.id} disabled={linhas.some((x, j) => j !== i && x.insumoId === ins.id)}>
                    {ins.nome}
                  </option>
                ))}
              </Select>
              <Input
                name="quantidade"
                inputMode="decimal"
                placeholder="0,000"
                value={l.quantidade}
                onChange={(e) => setLinhas((ls) => ls.map((x, j) => (j === i ? { ...x, quantidade: e.target.value } : x)))}
                wrapperClassName="w-32"
                className="tabular-nums"
                sufixo={<span className="mr-2 text-xs text-muted-foreground">{unidade(l.insumoId)}</span>}
                aria-label="Quantidade por unidade"
              />
              {comCusto && (
                <span className="w-16 shrink-0 text-right text-xs text-muted-foreground tabular-nums" aria-label="Custo desta linha">
                  {l.insumoId ? (custoLinha(l.chave) !== null ? reais(custoLinha(l.chave)!) : "sem custo") : ""}
                </span>
              )}
              <Button
                type="button"
                variante="ghost"
                tamanho="icon-sm"
                onClick={() => setLinhas((ls) => ls.filter((_, j) => j !== i))}
                aria-label="Remover insumo da ficha"
              >
                <Trash2 />
              </Button>
            </div>
          ))}
        </div>
        <Button
          type="button"
          variante="secondary"
          tamanho="sm"
          className="w-fit"
          onClick={() => setLinhas((ls) => [...ls, { chave: `nova-${Date.now()}`, insumoId: "", quantidade: "" }])}
        >
          <Plus /> Adicionar insumo
        </Button>
        {comCusto && <ResumoCusto linhas={linhasCusto} preco={produto.preco} meta={metaCmv} fechar={fechar} />}
      </SheetBody>
      <SheetFooter>
        <Button type="button" variante="secondary" onClick={fechar}>
          Cancelar
        </Button>
        <Button type="submit" carregando={pendente}>
          Salvar ficha técnica
        </Button>
      </SheetFooter>
    </form>
  );
}

/** Custo, CMV e lucro de 1 unidade do prato, com a ficha como está no formulário. */
function ResumoCusto({
  linhas,
  preco,
  meta,
  fechar,
}: {
  linhas: { nome: string; quantidade: number; custo: number | null }[];
  preco: number;
  meta: number;
  fechar: () => void;
}) {
  const validas = linhas.filter((l) => l.quantidade > 0);
  const custo = custoDoPrato(validas);
  const semCusto = validas.filter((l) => l.custo === null).map((l) => l.nome);
  if (!validas.length) return null;
  const fracao = custo ? cmv(custo.centavos, preco) : null;
  const situacao = fracao !== null ? SITUACAO_MARGEM[situacaoMargem(fracao, meta)] : null;
  return (
    <div className="mt-2 grid gap-2 rounded-lg border bg-muted/30 p-3.5">
      {custo && fracao !== null && situacao ? (
        <>
          <div className="grid grid-cols-3 gap-2 text-center">
            <Valor rotulo="Custo" valor={reais(custo.centavos)} />
            <Valor rotulo={`CMV (meta ${meta}%)`} valor={pctCmv(fracao)} classe={tomSuave[situacao.tom]} />
            <Valor rotulo="Lucro por unidade" valor={reais(preco - custo.centavos)} />
          </div>
          <p className="text-xs text-muted-foreground">
            Preço de venda {reais(preco)} · {situacao.rotulo.toLowerCase()}
            {!custo.completo && " · o custo real é maior: falta o custo de algum insumo"}
          </p>
        </>
      ) : (
        <p className="text-[13px] font-medium">Custo do prato ainda não calculado</p>
      )}
      {semCusto.length > 0 && (
        <p className="text-xs text-warning-soft-foreground">
          Sem custo cadastrado: {semCusto.join(", ")}.{" "}
          <Link href="/app/estoque" onClick={fechar} className="font-medium underline-offset-2 hover:underline">
            Definir no estoque
          </Link>
        </p>
      )}
    </div>
  );
}

function Valor({ rotulo, valor, classe }: { rotulo: string; valor: string; classe?: string }) {
  return (
    <div className={cn("rounded-md bg-card px-2 py-1.5", classe)}>
      <p className="text-[11px] opacity-80">{rotulo}</p>
      <p className="text-sm font-semibold tabular-nums">{valor}</p>
    </div>
  );
}
