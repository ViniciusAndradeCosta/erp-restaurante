"use client";

import { useMemo, useOptimistic, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { BookOpenText, CircleSlash, FlaskConical, Lock, Plus, Search, Sparkles, Tags, TrendingDown, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { useRecurso, useShell } from "@/components/layout/shell-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/controles";
import { EmptyState } from "@/components/ui/feedback";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/kpi";
import { tomTexto } from "@/components/ui/estilos";
import { Dica } from "@/components/ui/menu";
import { TBody, TD, TH, THead, TR, Tabela } from "@/components/ui/tabela";
import { DURACAO_DESFAZER, formData } from "@/hooks/use-acao";
import { numero, plural, reais } from "@/lib/formato";
import { OPERA_CAIXA, pode } from "@/lib/papeis";
import { cn, contem } from "@/lib/utils";
import { ConviteUpgrade } from "@/modules/planos/components/convite-upgrade";
import { alternarEsgotado, alternarProduto, aplicarPrecoSugerido } from "../actions";
import { SITUACAO_MARGEM, acimaDaMeta, pctCmv, precoSugerido, situacaoMargem } from "../lucro";
import type { DadosCardapio, ProdutoCardapio } from "../queries";
import { CategoriasDialog } from "./categorias-dialog";
import { ProdutoSheet } from "./produto-sheet";

type Filtro = "todos" | "inativos" | "esgotados" | "sem-ficha" | "margem-baixa" | `cat:${string}`;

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
  // Custos e margens são da gestão (dono e gerente) e dependem do lucro por prato no plano.
  const lucro = useRecurso("lucro_prato").liberado && podeEditar;
  const sugestao = useRecurso("sugestao_preco");
  const meta = dados.metaCmv;
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<Filtro>(
    (filtroInicial === "sem-ficha" && comFicha) || (filtroInicial === "margem-baixa" && lucro) || filtroInicial === "inativos"
      ? (filtroInicial as Filtro)
      : "todos",
  );
  const [edicao, setEdicao] = useState<{ id: string; aba: "dados" | "ficha" } | null>(
    produtoInicial ? { id: produtoInicial, aba: abaInicial ?? "dados" } : null,
  );
  const [novo, setNovo] = useState(false);
  const [categorias, setCategorias] = useState(false);
  const [, iniciar] = useTransition();
  const [produtos, alternarOtimista] = useOptimistic(dados.produtos, (atual, m: { id: string; campo: "ativo" | "esgotado" }) =>
    atual.map((p) => (p.id === m.id ? { ...p, [m.campo]: !p[m.campo] } : p)),
  );
  const podeEsgotar = pode(useShell().papel, OPERA_CAIXA);

  const visiveis = useMemo(
    () =>
      produtos.filter((p) => {
        if (!(contem(p.nome, busca) || contem(p.categoria, busca) || contem(p.descricao, busca))) return false;
        if (filtro === "inativos") return !p.ativo;
        if (filtro === "esgotados") return p.ativo && p.esgotado;
        if (filtro === "sem-ficha") return p.ficha.length === 0;
        if (filtro === "margem-baixa") return p.ativo && acimaDaMeta(p.cmv, meta);
        if (filtro.startsWith("cat:")) return p.categoriaId === filtro.slice(4);
        return true;
      }),
    [produtos, busca, filtro, meta],
  );
  const semFicha = produtos.filter((p) => p.ficha.length === 0).length;
  const margemBaixa = produtos.filter((p) => p.ativo && acimaDaMeta(p.cmv, meta)).length;
  const verSugestao = lucro && filtro === "margem-baixa";
  const inativos = produtos.filter((p) => !p.ativo).length;
  const esgotados = produtos.filter((p) => p.ativo && p.esgotado).length;
  const emEdicao = edicao ? produtos.find((p) => p.id === edicao.id) : null;

  function fecharEdicao() {
    setEdicao(null);
    if (produtoInicial) router.replace(pathname, { scroll: false });
  }

  function alternar(p: ProdutoCardapio) {
    iniciar(async () => {
      alternarOtimista({ id: p.id, campo: "ativo" });
      const r = await alternarProduto(formData({ id: p.id }));
      if (r.ok) toast.success(r.mensagem);
      else toast.error(r.erro);
    });
  }

  function esgotar(p: ProdutoCardapio) {
    iniciar(async () => {
      alternarOtimista({ id: p.id, campo: "esgotado" });
      const r = await alternarEsgotado(formData({ id: p.id }));
      if (r.ok) toast.success(r.mensagem);
      else toast.error(r.erro);
    });
  }

  function aplicarSugestao(p: ProdutoCardapio) {
    iniciar(async () => {
      const r = await aplicarPrecoSugerido(formData({ produtoId: p.id }));
      if (!r.ok) return void toast.error(r.erro);
      toast.success(r.mensagem, {
        duration: DURACAO_DESFAZER,
        action: r.dados && {
          label: "Desfazer",
          onClick: () =>
            void aplicarPrecoSugerido(formData({ produtoId: p.id, preco: (r.dados!.anterior / 100).toFixed(2) })).then((d) =>
              d.ok ? toast.info("Preço anterior restaurado") : toast.error(d.erro),
            ),
        },
      });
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
              {esgotados > 0 && chip("esgotados", <><CircleSlash className="size-3" /> Esgotados hoje</>, esgotados)}
              {inativos > 0 && chip("inativos", "Inativos", inativos)}
              {comFicha && semFicha > 0 && chip("sem-ficha", <><TriangleAlert className="size-3" /> Sem ficha técnica</>, semFicha)}
              {lucro && margemBaixa > 0 && chip("margem-baixa", <><TrendingDown className="size-3" /> Margem baixa</>, margemBaixa)}
            </div>
          </div>

          {verSugestao &&
            (sugestao.liberado ? (
              <p className="mb-3 flex items-start gap-2 rounded-lg border border-primary/20 bg-primary-soft/50 px-3.5 py-2.5 text-[13px] text-primary-soft-foreground">
                <Sparkles className="mt-0.5 size-4 shrink-0" />
                <span>
                  Pratos com CMV acima da meta de <strong>{meta}%</strong>. O preço sugerido traz o CMV de volta à meta,
                  arredondado no “,90”. Revise e aplique com um clique.
                </span>
              </p>
            ) : (
              <ConviteUpgrade recurso="sugestao_preco" plano={sugestao.plano} variante="faixa" className="mb-3" />
            ))}

          <div className="overflow-hidden rounded-xl border bg-card shadow-card">
            <Tabela>
              <THead>
                <tr>
                  <TH>Produto</TH>
                  <TH>Categoria</TH>
                  <TH className="text-right">Preço</TH>
                  {lucro && <TH className="text-right">Lucro por un.</TH>}
                  {verSugestao && <TH className="text-right">Preço sugerido</TH>}
                  <TH className="text-right">Vendas 30d</TH>
                  {comFicha && <TH>Ficha técnica</TH>}
                  <TH className="text-center">Hoje</TH>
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
                    {lucro && (
                      <TD className="text-right">
                        <CelulaLucro produto={p} meta={meta} />
                      </TD>
                    )}
                    {verSugestao && (
                      <TD className="text-right" onClick={(e) => e.stopPropagation()}>
                        {p.custo && (
                          <div className="flex items-center justify-end gap-2">
                            <span className="font-medium whitespace-nowrap tabular-nums">{reais(precoSugerido(p.custo.centavos, meta))}</span>
                            {sugestao.liberado ? (
                              <Button tamanho="xs" variante="soft" onClick={() => aplicarSugestao(p)}>
                                Aplicar
                              </Button>
                            ) : (
                              <Dica texto={`Aplicar o preço com um clique é do plano ${sugestao.plano ?? "Premium"}`}>
                                <span tabIndex={0} className="inline-flex rounded outline-none focus-visible:ring-2 focus-visible:ring-ring/50">
                                  <Lock className="size-3.5 text-muted-foreground" aria-label="Fora do seu plano" />
                                </span>
                              </Dica>
                            )}
                          </div>
                        )}
                      </TD>
                    )}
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
                    <TD className="text-center" onClick={(e) => e.stopPropagation()}>
                      {p.ativo && (
                        <button
                          type="button"
                          disabled={!podeEsgotar}
                          onClick={() => esgotar(p)}
                          aria-pressed={p.esgotado}
                          title={p.esgotado ? "Marcar como disponível" : "Marcar como esgotado hoje"}
                          className={cn(
                            "inline-flex h-6 items-center gap-1 rounded-full border px-2 text-[11px] font-medium whitespace-nowrap transition-colors disabled:cursor-default",
                            p.esgotado
                              ? "border-danger/40 bg-danger-soft text-danger-soft-foreground hover:bg-danger-soft/70"
                              : "border-success/30 bg-success-soft text-success-soft-foreground hover:bg-success-soft/70",
                          )}
                        >
                          <span className={cn("size-1.5 rounded-full", p.esgotado ? "bg-danger" : "bg-success")} />
                          {p.esgotado ? "Esgotado" : "Disponível"}
                        </button>
                      )}
                    </TD>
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
            metaCmv={lucro ? meta : undefined}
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

/** Lucro de 1 unidade (preço − custo da ficha) e o CMV colorido pela meta. */
function CelulaLucro({ produto: p, meta }: { produto: ProdutoCardapio; meta: number }) {
  if (!p.custo || p.cmv === null) {
    return <span className="text-xs text-muted-foreground">{p.ficha.length ? "Sem custo" : "Sem ficha"}</span>;
  }
  const situacao = SITUACAO_MARGEM[situacaoMargem(p.cmv, meta)];
  return (
    <div className="leading-tight" title={p.custo.completo ? undefined : "Falta o custo de algum insumo: o lucro real é menor"}>
      <p className="font-medium whitespace-nowrap tabular-nums">
        {reais(p.preco - p.custo.centavos)}
        {!p.custo.completo && <span className="text-warning">*</span>}
      </p>
      <p className={cn("text-[11px] tabular-nums", tomTexto[situacao.tom])}>CMV {pctCmv(p.cmv)}</p>
    </div>
  );
}
