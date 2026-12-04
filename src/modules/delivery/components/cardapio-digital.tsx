"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import {
  ArrowLeft,
  Bike,
  CircleCheckBig,
  Clock,
  Flame,
  MessageCircle,
  Minus,
  Phone,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  X,
} from "lucide-react";
import { Dialog as D } from "radix-ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Campo } from "@/components/ui/campo";
import { Input, Select } from "@/components/ui/input";
import { formatarTelefone, reais, tentarCentavos } from "@/lib/formato";
import { cn, contem } from "@/lib/utils";
import { enviarPedidoOnline } from "../actions";
import type { CardapioPublico, ProdutoPublico } from "../queries";
import { FORMAS_ENTREGA, MAX_ITENS, type ConfirmacaoPedido, type FormaEntrega, type ItemCarrinho } from "../regras";

type Cliente = { nome: string; telefone: string; bairroId: string; endereco: string; complemento: string };
type Etapa = "carrinho" | "entrega";

const CLIENTE_VAZIO: Cliente = { nome: "", telefone: "", bairroId: "", endereco: "", complemento: "" };

/** Estado salvo no aparelho: o carrinho sobrevive a recarregar a página, e os dados do cliente ao próximo pedido. */
function usePersistido<T>(chave: string, inicial: T) {
  const [valor, setValor] = useState<T>(inicial);
  // Só grava depois de ler: senão o valor inicial (vazio) apagaria o que estava salvo.
  const [lido, setLido] = useState(false);
  useEffect(() => {
    try {
      const salvo = localStorage.getItem(chave);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- leitura única do localStorage após montar (evita divergência no SSR)
      if (salvo) setValor(JSON.parse(salvo) as T);
    } catch {}
    setLido(true);
  }, [chave]);
  useEffect(() => {
    if (lido) localStorage.setItem(chave, JSON.stringify(valor));
  }, [chave, valor, lido]);
  return [valor, setValor] as const;
}

export function CardapioDigital({ slug, dados }: { slug: string; dados: CardapioPublico }) {
  const { restaurante: r, secoes, bairros } = dados;
  const [carrinho, setCarrinho] = usePersistido<ItemCarrinho[]>(`cardapio:${slug}:carrinho`, []);
  const [cliente, setCliente] = usePersistido<Cliente>(`cardapio:${slug}:cliente`, CLIENTE_VAZIO);
  const [busca, setBusca] = useState("");
  const [produtoAberto, setProdutoAberto] = useState<ProdutoPublico | null>(null);
  const [sacolaAberta, setSacolaAberta] = useState(false);
  const [confirmado, setConfirmado] = useState<ConfirmacaoPedido | null>(null);
  const [secaoAtiva, setSecaoAtiva] = useState(secoes[0]?.id ?? "");

  const produtos = useMemo(() => new Map(secoes.flatMap((s) => s.produtos.map((p) => [p.id, p] as const))), [secoes]);
  // Itens que saíram do cardápio (ou esgotaram) não contam no carrinho.
  const validos = carrinho.filter((i) => produtos.has(i.produtoId));
  const qtdItens = validos.reduce((s, i) => s + i.quantidade, 0);
  const subtotal = validos.reduce((s, i) => s + i.quantidade * (produtos.get(i.produtoId)?.preco ?? 0), 0);

  const filtradas = useMemo(
    () =>
      busca.trim()
        ? secoes
            .map((s) => ({ ...s, produtos: s.produtos.filter((p) => contem(p.nome, busca) || contem(p.descricao ?? "", busca)) }))
            .filter((s) => s.produtos.length)
        : secoes,
    [secoes, busca],
  );

  // Categoria em destaque conforme a rolagem.
  useEffect(() => {
    const alvos = secoes.map((s) => document.getElementById(`secao-${s.id}`)).filter(Boolean) as HTMLElement[];
    const obs = new IntersectionObserver(
      (entradas) => {
        const visivel = entradas.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (visivel) setSecaoAtiva(visivel.target.id.replace("secao-", ""));
      },
      { rootMargin: "-120px 0px -60% 0px" },
    );
    alvos.forEach((a) => obs.observe(a));
    return () => obs.disconnect();
  }, [secoes, busca]);

  function adicionar(produtoId: string, quantidade: number, observacao: string) {
    setCarrinho((c) => {
      const obs = observacao.trim();
      const i = c.findIndex((x) => x.produtoId === produtoId && (x.observacao ?? "") === obs);
      if (i >= 0) return c.map((x, j) => (j === i ? { ...x, quantidade: Math.min(50, x.quantidade + quantidade) } : x));
      return [...c, { produtoId, quantidade, observacao: obs || undefined }].slice(0, MAX_ITENS);
    });
  }

  if (confirmado) {
    return <Confirmacao restaurante={r} pedido={confirmado} aoNovoPedido={() => setConfirmado(null)} />;
  }

  return (
    <div className="min-h-dvh bg-muted/30 pb-28">
      {/* Cabeçalho */}
      <header className="border-b bg-card">
        <div className="mx-auto max-w-3xl px-4 pt-6 pb-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-2xl font-semibold tracking-tight">{r.nome}</h1>
              <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <Clock className="size-3.5" /> {r.tempoPreparo + Math.min(...bairros.map((b) => b.tempoMin), 999) || r.tempoPreparo}–
                  {r.tempoPreparo + Math.max(0, ...bairros.map((b) => b.tempoMin))} min
                </span>
                {r.pedidoMinimo > 0 && <span>Pedido mínimo {reais(r.pedidoMinimo)}</span>}
                {r.telefone && (
                  <a href={`tel:${r.telefone.replace(/\D/g, "")}`} className="inline-flex items-center gap-1 hover:text-foreground">
                    <Phone className="size-3.5" /> {formatarTelefone(r.telefone)}
                  </a>
                )}
              </p>
            </div>
            <Badge tom={r.aberto ? "success" : "neutral"} ponto>
              {r.aberto ? "Aberto para delivery" : "Fechado agora"}
            </Badge>
          </div>
          {!r.aberto && (
            <p className="mt-3 rounded-lg bg-warning-soft px-3 py-2 text-[13px] text-warning-soft-foreground">
              O restaurante não está recebendo pedidos pela internet agora. Você pode ver o cardápio à vontade.
            </p>
          )}
        </div>
      </header>

      {/* Busca e categorias (fixas no topo) */}
      <div className="sticky top-0 z-20 border-b bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80">
        <div className="mx-auto max-w-3xl px-4 py-2.5">
          <Input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar no cardápio"
            icone={<Search />}
            aria-label="Buscar no cardápio"
            type="search"
          />
          {!busca && (
            <nav className="-mx-4 mt-2 flex gap-1.5 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none]" aria-label="Categorias">
              {secoes.map((s) => (
                <a
                  key={s.id}
                  href={`#secao-${s.id}`}
                  className={cn(
                    "shrink-0 rounded-full px-3 py-1.5 text-[13px] font-medium whitespace-nowrap transition-colors",
                    secaoAtiva === s.id ? "bg-foreground text-background" : "bg-muted text-muted-foreground hover:text-foreground",
                  )}
                >
                  {s.nome}
                </a>
              ))}
            </nav>
          )}
        </div>
      </div>

      <main className={cn("mx-auto max-w-3xl px-4", qtdItens > 0 && "pb-20")}>
        {filtradas.length === 0 && (
          <p className="py-16 text-center text-sm text-muted-foreground">Nada encontrado para “{busca}”.</p>
        )}
        {filtradas.map((s) => (
          <section key={s.id} id={`secao-${s.id}`} className="scroll-mt-32 pt-6">
            <h2 className="mb-3 text-lg font-semibold tracking-tight">{s.nome}</h2>
            <ul className="grid gap-2.5 sm:grid-cols-2">
              {s.produtos.map((p) => {
                const noCarrinho = validos.filter((i) => i.produtoId === p.id).reduce((t, i) => t + i.quantidade, 0);
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      disabled={p.esgotado}
                      onClick={() => setProdutoAberto(p)}
                      className={cn(
                        "group flex h-full w-full flex-col rounded-xl border bg-card p-3.5 text-left shadow-xs transition-all outline-none",
                        "hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring/60 active:translate-y-0 active:scale-[0.99] motion-reduce:hover:translate-y-0",
                        "disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0 disabled:hover:shadow-xs",
                      )}
                    >
                      <span className="flex items-start justify-between gap-2">
                        <span className="text-[15px] leading-snug font-medium">{p.nome}</span>
                        {noCarrinho > 0 && (
                          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground tabular-nums animate-pop">
                            {noCarrinho}
                          </span>
                        )}
                      </span>
                      {p.descricao && <span className="mt-1 line-clamp-2 text-[13px] text-muted-foreground">{p.descricao}</span>}
                      <span className="mt-auto flex items-center gap-2 pt-3">
                        <span className="text-[15px] font-semibold tabular-nums">{reais(p.preco)}</span>
                        {p.esgotado ? (
                          <Badge tom="neutral">Esgotado</Badge>
                        ) : (
                          p.destaque && (
                            <Badge tom="warning">
                              <Flame className="size-3" /> Mais pedido
                            </Badge>
                          )
                        )}
                        {!p.esgotado && (
                          <span className="ml-auto flex size-8 items-center justify-center rounded-full bg-primary-soft text-primary-soft-foreground transition-[transform,background-color,color] group-hover:scale-110 group-hover:bg-primary group-hover:text-primary-foreground motion-reduce:transform-none">
                            <Plus className="size-4" />
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        <p className="py-10 text-center text-xs text-muted-foreground">Cardápio digital · Comanda ERP</p>
      </main>

      {/* Barra da sacola */}
      {qtdItens > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 p-3 backdrop-blur animate-slide-up">
          <div className="mx-auto max-w-3xl">
            <Button tamanho="lg" className="w-full justify-between" onClick={() => setSacolaAberta(true)}>
              <span className="flex items-center gap-2">
                <ShoppingBag /> Ver sacola
                <span key={qtdItens} className="rounded-full bg-primary-foreground/20 px-2 py-0.5 text-xs tabular-nums animate-pop">
                  {qtdItens}
                </span>
              </span>
              <span className="tabular-nums">{reais(subtotal)}</span>
            </Button>
          </div>
        </div>
      )}

      <DialogProduto
        produto={produtoAberto}
        aoFechar={() => setProdutoAberto(null)}
        aoAdicionar={(q, o) => {
          if (produtoAberto) adicionar(produtoAberto.id, q, o);
          setProdutoAberto(null);
        }}
      />

      <Sacola
        aberta={sacolaAberta}
        aoMudar={setSacolaAberta}
        slug={slug}
        dados={dados}
        itens={validos}
        produtos={produtos}
        subtotal={subtotal}
        cliente={cliente}
        setCliente={setCliente}
        setCarrinho={setCarrinho}
        aoConfirmar={(c) => {
          setCarrinho([]);
          setSacolaAberta(false);
          setConfirmado(c);
          window.scrollTo({ top: 0 });
        }}
      />
    </div>
  );
}

// ---------- Produto (quantidade e observação) ----------

function DialogProduto({
  produto: p,
  aoFechar,
  aoAdicionar,
}: {
  produto: ProdutoPublico | null;
  aoFechar: () => void;
  aoAdicionar: (quantidade: number, observacao: string) => void;
}) {
  return (
    <D.Root open={Boolean(p)} onOpenChange={(v) => !v && aoFechar()}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 bg-zinc-950/40 backdrop-blur-[2px] data-[state=open]:animate-fade-in data-[state=closed]:animate-fade-out" />
        <D.Content
          className={cn(
            "fixed inset-x-0 bottom-0 z-50 max-h-[90dvh] overflow-y-auto rounded-t-2xl border bg-popover p-5 shadow-pop outline-none",
            "sm:inset-0 sm:m-auto sm:h-fit sm:max-w-md sm:rounded-2xl",
            "data-[state=open]:animate-sheet-up data-[state=closed]:animate-fade-out sm:data-[state=open]:animate-dialog-in",
          )}
        >
          {p && <ConteudoProduto key={p.id} produto={p} aoAdicionar={aoAdicionar} />}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

function ConteudoProduto({ produto: p, aoAdicionar }: { produto: ProdutoPublico; aoAdicionar: (q: number, o: string) => void }) {
  const [qtd, setQtd] = useState(1);
  const [obs, setObs] = useState("");
  return (
    <>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <D.Title className="text-lg font-semibold tracking-tight">{p.nome}</D.Title>
          <D.Description className="mt-1 text-[13px] text-muted-foreground">{p.descricao || "Sem descrição"}</D.Description>
        </div>
        <D.Close className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground hover:text-foreground" aria-label="Fechar">
          <X className="size-4" />
        </D.Close>
      </div>
      <Campo rotulo="Alguma observação?" htmlFor="obs-item" opcional>
        <Input
          id="obs-item"
          value={obs}
          maxLength={120}
          onChange={(e) => setObs(e.target.value)}
          placeholder="Ex.: sem cebola, ponto da carne…"
        />
      </Campo>
      <div className="mt-5 flex items-center gap-3">
        <Contador valor={qtd} aoMudar={setQtd} />
        <Button tamanho="lg" className="flex-1 justify-between" onClick={() => aoAdicionar(qtd, obs)}>
          <span>Adicionar</span>
          <span className="tabular-nums">{reais(p.preco * qtd)}</span>
        </Button>
      </div>
    </>
  );
}

function Contador({ valor, aoMudar, min = 1 }: { valor: number; aoMudar: (v: number) => void; min?: number }) {
  return (
    <div className="flex h-11 items-center rounded-lg border bg-card">
      <button
        type="button"
        className="flex size-11 items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-40"
        onClick={() => aoMudar(Math.max(min, valor - 1))}
        disabled={valor <= min}
        aria-label="Diminuir"
      >
        <Minus className="size-4" />
      </button>
      <span className="w-6 text-center text-sm font-semibold tabular-nums" aria-live="polite">
        {valor}
      </span>
      <button
        type="button"
        className="flex size-11 items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-40"
        onClick={() => aoMudar(Math.min(50, valor + 1))}
        disabled={valor >= 50}
        aria-label="Aumentar"
      >
        <Plus className="size-4" />
      </button>
    </div>
  );
}

// ---------- Sacola e entrega ----------

function Sacola({
  aberta,
  aoMudar,
  slug,
  dados,
  itens,
  produtos,
  subtotal,
  cliente,
  setCliente,
  setCarrinho,
  aoConfirmar,
}: {
  aberta: boolean;
  aoMudar: (v: boolean) => void;
  slug: string;
  dados: CardapioPublico;
  itens: ItemCarrinho[];
  produtos: Map<string, ProdutoPublico>;
  subtotal: number;
  cliente: Cliente;
  setCliente: React.Dispatch<React.SetStateAction<Cliente>>;
  setCarrinho: React.Dispatch<React.SetStateAction<ItemCarrinho[]>>;
  aoConfirmar: (c: ConfirmacaoPedido) => void;
}) {
  const { restaurante: r, bairros } = dados;
  const [etapa, setEtapa] = useState<Etapa>("carrinho");
  const [forma, setForma] = useState<FormaEntrega>("PIX");
  const [troco, setTroco] = useState("");
  const [observacao, setObservacao] = useState("");
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  // Uma chave por carrinho: reenviar (clique duplo, rede lenta) nunca cria dois pedidos.
  const [chave, setChave] = useState(() => crypto.randomUUID());

  const bairro = bairros.find((b) => b.id === cliente.bairroId);
  const taxa = bairro?.taxaCentavos ?? 0;
  const total = subtotal + taxa;
  const faltaMinimo = Math.max(0, r.pedidoMinimo - subtotal);
  const mudar = (k: keyof Cliente, v: string) => {
    setCliente((c) => ({ ...c, [k]: v }));
    setErros((e) => ({ ...e, [k]: "" }));
  };

  function alterar(i: number, quantidade: number) {
    setCarrinho((c) => (quantidade <= 0 ? c.filter((_, j) => j !== i) : c.map((x, j) => (j === i ? { ...x, quantidade } : x))));
  }

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (pendente) return;
    setErroGeral(null);
    iniciar(async () => {
      const r2 = await enviarPedidoOnline({
        slug,
        chave,
        nome: cliente.nome,
        telefone: cliente.telefone,
        bairroId: cliente.bairroId,
        endereco: cliente.endereco,
        complemento: cliente.complemento,
        forma,
        trocoPara: forma === "DINHEIRO" ? tentarCentavos(troco) : null,
        observacao,
        itens,
      });
      if (r2.ok && r2.dados) {
        setChave(crypto.randomUUID());
        setEtapa("carrinho");
        setObservacao("");
        setTroco("");
        aoConfirmar(r2.dados);
      } else if (!r2.ok) {
        setErros(r2.campos ?? {});
        setErroGeral(r2.erro);
      }
    });
  }

  return (
    <D.Root
      open={aberta}
      onOpenChange={(v) => {
        aoMudar(v);
        if (!v) setEtapa("carrinho");
      }}
    >
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 bg-zinc-950/40 backdrop-blur-[2px] data-[state=open]:animate-fade-in data-[state=closed]:animate-fade-out" />
        <D.Content className="fixed inset-y-0 right-0 z-50 flex h-dvh w-full flex-col bg-popover shadow-pop outline-none sm:max-w-md sm:border-l data-[state=open]:animate-sheet-in data-[state=closed]:animate-sheet-out">
          <div className="flex items-center gap-2 border-b px-4 py-3.5">
            {etapa === "entrega" && (
              <button
                type="button"
                onClick={() => setEtapa("carrinho")}
                className="flex size-8 items-center justify-center rounded-full hover:bg-muted"
                aria-label="Voltar para a sacola"
              >
                <ArrowLeft className="size-4" />
              </button>
            )}
            <D.Title className="flex-1 text-base font-semibold">{etapa === "carrinho" ? "Sua sacola" : "Entrega e pagamento"}</D.Title>
            <D.Description className="sr-only">Revise os itens e finalize o pedido de delivery</D.Description>
            <D.Close className="flex size-8 items-center justify-center rounded-full bg-muted text-muted-foreground hover:text-foreground" aria-label="Fechar">
              <X className="size-4" />
            </D.Close>
          </div>

          {etapa === "carrinho" ? (
            <>
              <div className="flex-1 overflow-y-auto px-4 py-3">
                {itens.length === 0 ? (
                  <p className="py-16 text-center text-sm text-muted-foreground">Sua sacola está vazia.</p>
                ) : (
                  <ul className="divide-y">
                    {itens.map((i, idx) => {
                      const p = produtos.get(i.produtoId)!;
                      return (
                        <li key={`${i.produtoId}-${i.observacao ?? ""}`} className="flex items-center gap-3 py-3">
                          <div className="min-w-0 flex-1">
                            <p className="text-[14px] font-medium">{p.nome}</p>
                            {i.observacao && <p className="truncate text-xs text-muted-foreground">Obs.: {i.observacao}</p>}
                            <p className="mt-0.5 text-[13px] font-semibold tabular-nums">{reais(p.preco * i.quantidade)}</p>
                            {p.esgotado && <p className="text-xs text-danger">Esgotou: remova para continuar</p>}
                          </div>
                          {i.quantidade === 1 ? (
                            <button
                              type="button"
                              className="flex size-9 items-center justify-center rounded-lg text-danger hover:bg-danger-soft"
                              onClick={() => alterar(idx, 0)}
                              aria-label={`Remover ${p.nome}`}
                            >
                              <Trash2 className="size-4" />
                            </button>
                          ) : null}
                          <Contador valor={i.quantidade} aoMudar={(v) => alterar(idx, v)} min={1} />
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
              <div className="border-t p-4">
                <Linha rotulo="Subtotal" valor={reais(subtotal)} />
                {faltaMinimo > 0 && (
                  <p className="mt-2 text-xs text-warning-soft-foreground">
                    Faltam {reais(faltaMinimo)} para o pedido mínimo de {reais(r.pedidoMinimo)}.
                  </p>
                )}
                <Button
                  tamanho="lg"
                  className="mt-3 w-full"
                  disabled={!itens.length || faltaMinimo > 0 || !r.aberto || itens.some((i) => produtos.get(i.produtoId)?.esgotado)}
                  onClick={() => setEtapa("entrega")}
                >
                  {r.aberto ? "Continuar" : "Restaurante fechado agora"}
                </Button>
              </div>
            </>
          ) : (
            <form onSubmit={enviar} className="flex min-h-0 flex-1 flex-col" noValidate>
              <div className="grid flex-1 content-start gap-3.5 overflow-y-auto px-4 py-4">
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <Campo rotulo="Seu nome" htmlFor="nome" erro={erros.nome}>
                    <Input id="nome" autoComplete="name" value={cliente.nome} onChange={(e) => mudar("nome", e.target.value)} invalido={Boolean(erros.nome)} />
                  </Campo>
                  <Campo rotulo="WhatsApp" htmlFor="tel" erro={erros.telefone}>
                    <Input
                      id="tel"
                      inputMode="tel"
                      autoComplete="tel-national"
                      placeholder="(11) 99999-8888"
                      value={formatarTelefone(cliente.telefone)}
                      onChange={(e) => mudar("telefone", e.target.value.replace(/\D/g, "").slice(0, 11))}
                      invalido={Boolean(erros.telefone)}
                    />
                  </Campo>
                </div>
                <Campo rotulo="Bairro" htmlFor="bairro" erro={erros.bairroId}>
                  <Select id="bairro" value={cliente.bairroId} onChange={(e) => mudar("bairroId", e.target.value)} invalido={Boolean(erros.bairroId)}>
                    <option value="">Escolha o bairro</option>
                    {bairros.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.nome} · {b.taxaCentavos ? reais(b.taxaCentavos) : "entrega grátis"} · ~{r.tempoPreparo + b.tempoMin} min
                      </option>
                    ))}
                  </Select>
                </Campo>
                <Campo rotulo="Rua e número" htmlFor="end" erro={erros.endereco}>
                  <Input
                    id="end"
                    autoComplete="street-address"
                    placeholder="Rua das Flores, 120"
                    value={cliente.endereco}
                    onChange={(e) => mudar("endereco", e.target.value)}
                    invalido={Boolean(erros.endereco)}
                  />
                </Campo>
                <Campo rotulo="Complemento e referência" htmlFor="comp" opcional>
                  <Input id="comp" placeholder="Apto 32, bloco B, portão azul" value={cliente.complemento} onChange={(e) => mudar("complemento", e.target.value)} />
                </Campo>

                <fieldset className="grid gap-2">
                  <legend className="mb-1.5 text-[13px] font-medium">Pagamento na entrega</legend>
                  <div className="grid grid-cols-2 gap-2">
                    {FORMAS_ENTREGA.map(([v, rotulo]) => (
                      <label
                        key={v}
                        className={cn(
                          "flex cursor-pointer items-center justify-center rounded-lg border px-2 py-2.5 text-center text-[13px] font-medium transition-colors",
                          forma === v ? "border-primary bg-primary-soft text-primary-soft-foreground" : "hover:bg-muted",
                        )}
                      >
                        <input type="radio" name="forma" value={v} checked={forma === v} onChange={() => setForma(v)} className="sr-only" />
                        {rotulo}
                      </label>
                    ))}
                  </div>
                </fieldset>
                {forma === "DINHEIRO" && (
                  <Campo rotulo="Troco para quanto?" htmlFor="troco" erro={erros.trocoPara} opcional dica="Deixe em branco se não precisar de troco.">
                    <Input id="troco" inputMode="decimal" placeholder="100,00" value={troco} onChange={(e) => setTroco(e.target.value)} invalido={Boolean(erros.trocoPara)} />
                  </Campo>
                )}
                <Campo rotulo="Observação do pedido" htmlFor="obs-pedido" opcional>
                  <Input id="obs-pedido" maxLength={200} placeholder="Ex.: tocar o interfone 12" value={observacao} onChange={(e) => setObservacao(e.target.value)} />
                </Campo>
              </div>
              <div className="border-t p-4">
                <Linha rotulo="Subtotal" valor={reais(subtotal)} />
                <Linha rotulo="Entrega" valor={bairro ? (taxa ? reais(taxa) : "Grátis") : "Escolha o bairro"} />
                <Linha rotulo="Total" valor={reais(total)} forte />
                {erroGeral && (
                  <p role="alert" className="mt-2 rounded-md bg-danger-soft px-3 py-2 text-[13px] text-danger">
                    {erroGeral}
                  </p>
                )}
                <Button type="submit" tamanho="lg" className="mt-3 w-full" carregando={pendente}>
                  <Bike /> Fazer pedido · {reais(total)}
                </Button>
              </div>
            </form>
          )}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

function Linha({ rotulo, valor, forte }: { rotulo: string; valor: string; forte?: boolean }) {
  return (
    <p className={cn("flex justify-between py-0.5 text-[13px]", forte ? "mt-1 text-[15px] font-semibold" : "text-muted-foreground")}>
      <span>{rotulo}</span>
      <span className="tabular-nums">{valor}</span>
    </p>
  );
}

// ---------- Confirmação ----------

function Confirmacao({
  restaurante: r,
  pedido: p,
  aoNovoPedido,
}: {
  restaurante: CardapioPublico["restaurante"];
  pedido: ConfirmacaoPedido;
  aoNovoPedido: () => void;
}) {
  const forma = FORMAS_ENTREGA.find(([v]) => v === p.forma)?.[1] ?? p.forma;
  const whats = r.telefone?.replace(/\D/g, "");
  const texto = encodeURIComponent(`Olá! Acabei de fazer o pedido #${p.numero} pelo cardápio digital (${reais(p.total)}).`);
  return (
    <div className="flex min-h-dvh items-center justify-center bg-muted/30 p-4">
      <div className="w-full max-w-sm rounded-2xl border bg-card p-6 text-center shadow-sm animate-dialog-in">
        <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-success-soft text-success animate-pop">
          <CircleCheckBig className="size-7" />
        </span>
        <h1 className="mt-4 text-xl font-semibold tracking-tight">Pedido recebido!</h1>
        <p className="mt-1 text-sm text-muted-foreground">{r.nome} já está com o seu pedido.</p>
        <div className="mt-5 grid gap-2 rounded-xl bg-muted/50 p-4 text-left text-[13px]">
          <Linha rotulo="Número do pedido" valor={`#${p.numero}`} forte />
          <Linha rotulo="Total" valor={reais(p.total)} />
          <Linha rotulo="Pagamento" valor={`${forma}${p.trocoPara ? ` · troco p/ ${reais(p.trocoPara)}` : ""}`} />
          <Linha rotulo="Previsão de entrega" valor={`~${p.previsaoMin} min`} />
        </div>
        {whats && (
          <a
            href={`https://wa.me/55${whats}?text=${texto}`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#25D366] px-5 text-[15px] font-medium text-white hover:brightness-95"
          >
            <MessageCircle className="size-4" /> Falar com o restaurante
          </a>
        )}
        <Button variante="ghost" className="mt-2 w-full" onClick={aoNovoPedido}>
          Fazer outro pedido
        </Button>
      </div>
    </div>
  );
}
