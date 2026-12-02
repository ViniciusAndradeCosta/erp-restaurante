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
import { centavosParaTexto } from "@/lib/formato";
import { ConviteUpgrade } from "@/modules/planos/components/convite-upgrade";
import { opcoesProduto, salvarFichaTecnica, salvarProduto } from "../actions";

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
}: {
  aberto: boolean;
  aoMudar: (v: boolean) => void;
  produto?: ProdutoEdicao | null;
  abaInicial?: "dados" | "ficha";
  opcoes?: Opcoes;
}) {
  return (
    <Dialog open={aberto} onOpenChange={aoMudar}>
      <SheetContent className="sm:max-w-lg">
        <Conteudo key={produto?.id ?? "novo"} produto={produto ?? null} abaInicial={abaInicial} opcoesIniciais={opcoes} fechar={() => aoMudar(false)} />
      </SheetContent>
    </Dialog>
  );
}

function Conteudo({
  produto,
  abaInicial,
  opcoesIniciais,
  fechar,
}: {
  produto: ProdutoEdicao | null;
  abaInicial: "dados" | "ficha";
  opcoesIniciais?: Opcoes;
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
        <FichaTecnica produto={produto} insumos={opcoes?.insumos ?? []} fechar={fechar} />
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
  fechar,
}: {
  produto: ProdutoEdicao;
  insumos: { id: string; nome: string; unidade: string }[];
  fechar: () => void;
}) {
  const [linhas, setLinhas] = useState(
    produto.ficha.length
      ? produto.ficha.map((f) => ({ chave: f.insumoId, insumoId: f.insumoId, quantidade: String(f.quantidade).replace(".", ",") }))
      : [{ chave: "nova-0", insumoId: "", quantidade: "" }],
  );
  const { onSubmit, pendente } = useAcao(salvarFichaTecnica, { aoSucesso: fechar });
  const unidade = (id: string) => insumos.find((i) => i.id === id)?.unidade ?? "";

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
