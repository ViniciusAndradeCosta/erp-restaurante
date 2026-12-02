"use client";

import { useState, useTransition } from "react";
import { Check, Pencil, Plus, Tags, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { useConfirmar } from "@/components/providers/providers";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/feedback";
import { Input } from "@/components/ui/input";
import { formData, useAcao } from "@/hooks/use-acao";
import { criarCategoria, excluirCategoria, renomearCategoria } from "../actions";

type Categoria = { id: string; nome: string; produtos: number };

export function CategoriasDialog({ aberto, aoMudar, categorias }: { aberto: boolean; aoMudar: (v: boolean) => void; categorias: Categoria[] }) {
  const confirmar = useConfirmar();
  const [editando, setEditando] = useState<string | null>(null);
  const [nomeEdicao, setNomeEdicao] = useState("");
  const [, iniciar] = useTransition();
  const [novo, setNovo] = useState("");
  const { onSubmit, pendente, erros, limparErro } = useAcao(criarCategoria, { aoSucesso: () => setNovo("") });

  function salvarNome(c: Categoria) {
    iniciar(async () => {
      const r = await renomearCategoria(formData({ id: c.id, nome: nomeEdicao }));
      if (r.ok) {
        toast.success(r.mensagem);
        setEditando(null);
      } else toast.error(r.erro);
    });
  }

  async function excluir(c: Categoria) {
    const ok = await confirmar({
      titulo: `Excluir a categoria "${c.nome}"?`,
      descricao: c.produtos
        ? `Os ${c.produtos} produtos dela continuam no cardápio, só ficam sem categoria.`
        : "A categoria está vazia.",
      confirmar: "Excluir categoria",
      perigo: true,
    });
    if (!ok) return;
    iniciar(async () => {
      const r = await excluirCategoria(formData({ id: c.id }));
      if (r.ok) toast.success(r.mensagem);
      else toast.error(r.erro);
    });
  }

  return (
    <Dialog open={aberto} onOpenChange={aoMudar}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Tags className="size-4 text-primary" /> Categorias
          </DialogTitle>
          <DialogDescription>Organizam o cardápio e a tela de vendas.</DialogDescription>
        </DialogHeader>

        {categorias.length === 0 ? (
          <EmptyState compacto icone={<Tags />} titulo="Nenhuma categoria ainda" descricao="Ex.: Pratos, Bebidas, Sobremesas." />
        ) : (
          <ul className="-mx-2 mb-4 grid max-h-72 gap-0.5 overflow-y-auto">
            {categorias.map((c) => (
              <li key={c.id} className="group flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-muted/60">
                {editando === c.id ? (
                  <>
                    <Input
                      value={nomeEdicao}
                      onChange={(e) => setNomeEdicao(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          salvarNome(c);
                        }
                        if (e.key === "Escape") setEditando(null);
                      }}
                      className="h-8"
                      wrapperClassName="flex-1"
                      autoFocus
                      aria-label="Novo nome da categoria"
                    />
                    <Button tamanho="icon-xs" variante="ghost" onClick={() => salvarNome(c)} aria-label="Salvar nome">
                      <Check />
                    </Button>
                    <Button tamanho="icon-xs" variante="ghost" onClick={() => setEditando(null)} aria-label="Cancelar edição">
                      <X />
                    </Button>
                  </>
                ) : (
                  <>
                    <span className="flex-1 truncate text-[13px] font-medium">{c.nome}</span>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {c.produtos} {c.produtos === 1 ? "produto" : "produtos"}
                    </span>
                    <Button
                      tamanho="icon-xs"
                      variante="ghost"
                      onClick={() => {
                        setEditando(c.id);
                        setNomeEdicao(c.nome);
                      }}
                      aria-label={`Renomear ${c.nome}`}
                    >
                      <Pencil />
                    </Button>
                    <Button tamanho="icon-xs" variante="danger-ghost" onClick={() => excluir(c)} aria-label={`Excluir ${c.nome}`}>
                      <Trash2 />
                    </Button>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}

        <form onSubmit={onSubmit} className="flex items-start gap-2 border-t pt-4">
          <Input
            name="nome"
            value={novo}
            onChange={(e) => {
              setNovo(e.target.value);
              limparErro("nome");
            }}
            placeholder="Nova categoria"
            wrapperClassName="flex-1"
            invalido={Boolean(erros.nome)}
            aria-label="Nome da nova categoria"
          />
          <Button type="submit" carregando={pendente} disabled={!novo.trim()}>
            <Plus /> Adicionar
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
