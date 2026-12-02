"use client";

import { useMemo, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Ellipsis, Pencil, Plus, Search, Trash2, UserPlus, UsersRound } from "lucide-react";
import { toast } from "sonner";
import { useConfirmar } from "@/components/providers/providers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Segmentado } from "@/components/ui/controles";
import { Avatar, EmptyState } from "@/components/ui/feedback";
import { Input } from "@/components/ui/input";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@/components/ui/menu";
import { TBody, TD, TH, THead, TR, Tabela } from "@/components/ui/tabela";
import { formData } from "@/hooks/use-acao";
import { reais, tempoDecorrido } from "@/lib/formato";
import { contem } from "@/lib/utils";
import { excluirCliente } from "../actions";
import type { ClienteListado } from "../queries";
import { ClienteSheet } from "./cliente-sheet";

type Filtro = "todos" | "recorrentes" | "novos" | "inativos";
type Ordem = "nome" | "total" | "recente";

export function ListaClientes({
  clientes,
  podeExcluir,
  clienteInicial,
  agora,
}: {
  clientes: ClienteListado[];
  podeExcluir: boolean;
  clienteInicial?: string;
  agora: number;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const confirmar = useConfirmar();
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [ordem, setOrdem] = useState<Ordem>("total");
  const [edicao, setEdicao] = useState<string | null>(clienteInicial ?? null);
  const [novo, setNovo] = useState(false);
  const [, iniciar] = useTransition();
  const limite30 = agora - 30 * 864e5;

  const visiveis = useMemo(
    () =>
      clientes
        .filter((c) => contem(c.nome, busca) || contem(c.telefone, busca) || contem(c.email, busca))
        .filter((c) => {
          if (filtro === "recorrentes") return c.pedidos >= 2;
          if (filtro === "novos") return c.novo;
          if (filtro === "inativos") return !c.ultimoPedido || new Date(c.ultimoPedido).getTime() < limite30;
          return true;
        })
        .sort((a, b) =>
          ordem === "total"
            ? b.total - a.total
            : ordem === "recente"
              ? (b.ultimoPedido ?? "").localeCompare(a.ultimoPedido ?? "")
              : a.nome.localeCompare(b.nome),
        ),
    [clientes, busca, filtro, ordem, limite30],
  );
  const emEdicao = edicao ? clientes.find((c) => c.id === edicao) : null;

  function fechar() {
    setEdicao(null);
    if (clienteInicial) router.replace(pathname, { scroll: false });
  }

  async function excluir(c: ClienteListado) {
    const ok = await confirmar({
      titulo: `Excluir ${c.nome}?`,
      descricao: c.pedidos ? `Os ${c.pedidos} pedidos dele continuam no histórico, sem o vínculo de cliente.` : "Este cliente não tem pedidos.",
      confirmar: "Excluir cliente",
      perigo: true,
    });
    if (!ok) return;
    iniciar(async () => {
      const r = await excluirCliente(formData({ id: c.id }));
      if (r.ok) toast.success(r.mensagem);
      else toast.error(r.erro);
    });
  }

  if (clientes.length === 0) {
    return (
      <>
        <div className="rounded-xl border border-dashed bg-card">
          <EmptyState
            icone={<UsersRound />}
            titulo="Conheça quem compra de você"
            descricao="Cadastre clientes de delivery e convênios para ver frequência, ticket e o histórico de cada um."
          >
            <Button onClick={() => setNovo(true)}>
              <UserPlus /> Cadastrar primeiro cliente
            </Button>
          </EmptyState>
        </div>
        <ClienteSheet aberto={novo} aoMudar={setNovo} />
      </>
    );
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Segmentado
          rotulo="Segmento"
          valor={filtro}
          aoMudar={setFiltro}
          opcoes={[
            { valor: "todos", rotulo: "Todos", contagem: clientes.length },
            { valor: "recorrentes", rotulo: "Recorrentes", contagem: clientes.filter((c) => c.pedidos >= 2).length },
            { valor: "novos", rotulo: "Novos no mês", contagem: clientes.filter((c) => c.novo).length },
            { valor: "inativos", rotulo: "Sem pedir há 30 dias" },
          ]}
        />
        <Input
          wrapperClassName="w-full sm:ml-auto sm:w-64"
          icone={<Search />}
          placeholder="Nome, telefone ou e-mail"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          aria-label="Buscar cliente"
        />
        <Button onClick={() => setNovo(true)}>
          <Plus /> Novo cliente
        </Button>
      </div>

      <div className="overflow-hidden rounded-xl border bg-card shadow-card">
        <Tabela>
          <THead>
            <tr>
              <TH>
                <button type="button" onClick={() => setOrdem("nome")} className="hover:text-foreground">
                  Cliente {ordem === "nome" && "↓"}
                </button>
              </TH>
              <TH>Contato</TH>
              <TH className="text-right">Pedidos</TH>
              <TH className="text-right">
                <button type="button" onClick={() => setOrdem("total")} className="hover:text-foreground">
                  Total gasto {ordem === "total" && "↓"}
                </button>
              </TH>
              <TH>
                <button type="button" onClick={() => setOrdem("recente")} className="hover:text-foreground">
                  Último pedido {ordem === "recente" && "↓"}
                </button>
              </TH>
              <TH className="w-px" />
            </tr>
          </THead>
          <TBody>
            {visiveis.map((c) => (
              <TR key={c.id} className="cursor-pointer" onClick={() => setEdicao(c.id)}>
                <TD>
                  <div className="flex items-center gap-3">
                    <Avatar nome={c.nome} />
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 font-medium">
                        <span className="truncate">{c.nome}</span>
                        {c.novo && <Badge tom="primary">Novo</Badge>}
                        {c.pedidos >= 5 && <Badge tom="success">Fiel</Badge>}
                      </p>
                      {c.endereco && <p className="truncate text-xs text-muted-foreground">{c.endereco}</p>}
                    </div>
                  </div>
                </TD>
                <TD className="text-muted-foreground">
                  <p className="tabular-nums">{c.telefone ?? "—"}</p>
                  {c.email && <p className="truncate text-xs">{c.email}</p>}
                </TD>
                <TD className="text-right tabular-nums">{c.pedidos}</TD>
                <TD className="text-right font-medium tabular-nums">{c.total ? reais(c.total) : "—"}</TD>
                <TD className="text-muted-foreground">{c.ultimoPedido ? tempoDecorrido(new Date(c.ultimoPedido), new Date(agora)) : "Nunca"}</TD>
                <TD onClick={(e) => e.stopPropagation()}>
                  <Menu>
                    <MenuTrigger asChild>
                      <Button tamanho="icon-xs" variante="ghost" aria-label={`Ações para ${c.nome}`}>
                        <Ellipsis />
                      </Button>
                    </MenuTrigger>
                    <MenuContent>
                      <MenuItem onSelect={() => setEdicao(c.id)}>
                        <Pencil /> Editar
                      </MenuItem>
                      {podeExcluir && (
                        <>
                          <MenuSeparator />
                          <MenuItem tom="danger" onSelect={() => excluir(c)}>
                            <Trash2 /> Excluir
                          </MenuItem>
                        </>
                      )}
                    </MenuContent>
                  </Menu>
                </TD>
              </TR>
            ))}
          </TBody>
        </Tabela>
        {visiveis.length === 0 && <p className="p-8 text-center text-sm text-muted-foreground">Nenhum cliente com esses filtros.</p>}
      </div>

      <ClienteSheet aberto={novo} aoMudar={setNovo} />
      <ClienteSheet aberto={Boolean(emEdicao)} aoMudar={(v) => !v && fechar()} cliente={emEdicao} />
    </>
  );
}
