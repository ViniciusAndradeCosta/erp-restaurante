"use client";

import { useMemo, useOptimistic, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { BookOpenText, FlaskConical, Plus, Search, Tags, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { useRecurso } from "@/components/layout/shell-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/controles";
import { EmptyState } from "@/components/ui/feedback";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/kpi";
import { TBody, TD, TH, THead, TR, Tabela } from "@/components/ui/tabela";
import { formData } from "@/hooks/use-acao";
import { numero, plural, reais } from "@/lib/formato";
import { cn, contem } from "@/lib/utils";
import { alternarProduto } from "../actions";
import type { DadosCardapio, ProdutoCardapio } from "../queries";
import { CategoriasDialog } from "./categorias-dialog";
import { ProdutoSheet } from "./produto-sheet";

type Filtro = "todos" | "inativos" | "sem-ficha" | `cat:${string}`;

export function ListaCardapio({
  dados,
  podeEditar,
  produtoInicial,
  abaInicial,
  filtroInicial,
}: {
  dados: DadosCardapio;
  podeEditar: boolean;
  produtoInicial?: string;
  abaInicial?: "dados" | "ficha";
  filtroInicial?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  // Sem a ficha técnica no plano, a coluna e o filtro "Sem ficha" somem; a aba da gaveta mostra o convite.
  const comFicha = useRecurso("ficha_tecnica").liberado;
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<Filtro>(
    (filtroInicial === "sem-ficha" && comFicha) || filtroInicial === "inativos" ? (filtroInicial as Filtro) : "todos",
  );
  const [edicao, setEdicao] = useState<{ id: string; aba: "dados" | "ficha" } | null>(
    produtoInicial ? { id: produtoInicial, aba: abaInicial ?? "dados" } : null,
  );
  const [novo, setNovo] = useState(false);
  const [categorias, setCategorias] = useState(false);
  const [, iniciar] = useTransition();
  const [produtos, alternarOtimista] = useOptimistic(dados.produtos, (atual, id: string) =>
    atual.map((p) => (p.id === id ? { ...p, ativo: !p.ativo } : p)),
  );

  const visiveis = useMemo(
    () =>
      produtos.filter((p) => {
        if (!(contem(p.nome, busca) || contem(p.categoria, busca) || contem(p.descricao, busca))) return false;
        if (filtro === "inativos") return !p.ativo;
        if (filtro === "sem-ficha") return p.ficha.length === 0;
        if (filtro.startsWith("cat:")) return p.categoriaId === filtro.slice(4);
        return true;
      }),
    [produtos, busca, filtro],
  );
  const semFicha = produtos.filter((p) => p.ficha.length === 0).length;
  const inativos = produtos.filter((p) => !p.ativo).length;
  const emEdicao = edicao ? produtos.find((p) => p.id === edicao.id) : null;

  function fecharEdicao() {
    setEdicao(null);
    if (produtoInicial) router.replace(pathname, { scroll: false });
  }

  function alternar(p: ProdutoCardapio) {
    iniciar(async () => {
      alternarOtimista(p.id);
      const r = await alternarProduto(formData({ id: p.id }));
      if (r.ok) toast.success(r.mensagem);
      else toast.error(r.erro);
    });
  }

  const chip = (valor: Filtro, rotulo: React.ReactNode, contagem?: number) => (
    <button
      key={valor}
      type="button"
      role="radio"
      aria-checked={filtro === valor}
      onClick={() => setFiltro(valor)}
      className={cn(
        "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors",
        filtro === valor ? "border-primary/40 bg-primary-soft text-primary-soft-foreground" : "text-muted-foreground hover:text-foreground",
      )}
    >
      {rotulo}
      {contagem !== undefined && <span className="tabular-nums opacity-70">{contagem}</span>}
    </button>
  );

  return (
    <div className="animate-enter">
      <PageHeader
        titulo="Cardápio"
        descricao={`${plural(produtos.length - inativos, "produto", "produtos")} à venda em ${plural(dados.categorias.length, "categoria", "categorias")}`}
        acoes={
          podeEditar && (
            <>
              <Button variante="secondary" onClick={() => setCategorias(true)}>
                <Tags /> Categorias
              </Button>
              <Button onClick={() => setNovo(true)}>
                <Plus /> Novo produto
              </Button>
            </>
          )
        }
      />

      {produtos.length === 0 ? (
        <div className="rounded-xl border border-dashed bg-card">
          <EmptyState
            icone={<BookOpenText />}
            titulo="Monte seu cardápio"
            descricao="Cadastre produtos com preço e categoria. Eles aparecem na hora na tela de pedidos."
          >
            {podeEditar && (
              <>
                <Button onClick={() => setNovo(true)}>
                  <Plus /> Adicionar primeiro produto
                </Button>
                <Button variante="secondary" onClick={() => setCategorias(true)}>
                  <Tags /> Criar categorias
                </Button>
              </>
            )}
          </EmptyState>
        </div>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <Input
              wrapperClassName="w-full sm:w-72"
              icone={<Search />}
              placeholder="Buscar produto"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              aria-label="Buscar produto"
            />
            <div className="flex max-w-full gap-1.5 overflow-x-auto pb-0.5" role="radiogroup" aria-label="Filtros">
              {chip("todos", "Todos", produtos.length)}
              {dados.categorias.map((c) => chip(`cat:${c.id}`, c.nome, c.produtos))}
              {inativos > 0 && chip("inativos", "Inativos", inativos)}
              {comFicha && semFicha > 0 && chip("sem-ficha", <><TriangleAlert className="size-3" /> Sem ficha técnica</>, semFicha)}
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border bg-card shadow-card">
            <Tabela>
              <THead>
                <tr>
                  <TH>Produto</TH>
                  <TH>Categoria</TH>
                  <TH className="text-right">Preço</TH>
                  <TH className="text-right">Vendas 30d</TH>
                  {comFicha && <TH>Ficha técnica</TH>}
                  <TH className="text-right">Ativo</TH>
                </tr>
              </THead>
              <TBody>
                {visiveis.map((p) => (
                  <TR
                    key={p.id}
                    className={cn(podeEditar && "cursor-pointer", !p.ativo && "text-muted-foreground")}
                    onClick={() => podeEditar && setEdicao({ id: p.id, aba: "dados" })}
                  >
                    <TD className="max-w-80">
                      <p className={cn("truncate font-medium", !p.ativo && "line-through decoration-muted-foreground/40")}>{p.nome}</p>
                      {p.descricao && <p className="truncate text-xs text-muted-foreground">{p.descricao}</p>}
                    </TD>
                    <TD>{p.categoria ? <Badge>{p.categoria}</Badge> : <span className="text-xs text-muted-foreground">—</span>}</TD>
                    <TD className="text-right font-medium tabular-nums">{reais(p.preco)}</TD>
                    <TD className="text-right tabular-nums">{p.vendidos30 ? numero(p.vendidos30) : "—"}</TD>
                    {comFicha && (
                      <TD onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          disabled={!podeEditar}
                          onClick={() => setEdicao({ id: p.id, aba: "ficha" })}
                          className="rounded-md disabled:cursor-default"
                        >
                          {p.ficha.length ? (
                            <Badge tom="success">
                              <FlaskConical className="size-3" /> {p.ficha.length} {p.ficha.length === 1 ? "insumo" : "insumos"}
                            </Badge>
                          ) : (
                            <Badge tom="warning">Sem ficha</Badge>
                          )}
                        </button>
                      </TD>
                    )}
                    <TD className="text-right" onClick={(e) => e.stopPropagation()}>
                      <Switch
                        checked={p.ativo}
                        onCheckedChange={() => alternar(p)}
                        disabled={!podeEditar}
                        aria-label={p.ativo ? `Desativar ${p.nome}` : `Ativar ${p.nome}`}
                      />
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Tabela>
            {visiveis.length === 0 && <p className="p-8 text-center text-sm text-muted-foreground">Nenhum produto com esses filtros.</p>}
          </div>
        </>
      )}

      {podeEditar && (
        <>
          <ProdutoSheet aberto={novo} aoMudar={setNovo} opcoes={{ categorias: dados.categorias, insumos: dados.insumos }} />
          <ProdutoSheet
            aberto={Boolean(emEdicao)}
            aoMudar={(v) => !v && fecharEdicao()}
            abaInicial={edicao?.aba}
            opcoes={{ categorias: dados.categorias, insumos: dados.insumos }}
            produto={
              emEdicao
                ? {
                    id: emEdicao.id,
                    nome: emEdicao.nome,
                    descricao: emEdicao.descricao,
                    preco: emEdicao.preco,
                    categoriaId: emEdicao.categoriaId,
                    ficha: emEdicao.ficha.map((f) => ({ insumoId: f.insumoId, quantidade: f.quantidade })),
                  }
                : null
            }
          />
          <CategoriasDialog aberto={categorias} aoMudar={setCategorias} categorias={dados.categorias} />
        </>
      )}
    </div>
  );
}
