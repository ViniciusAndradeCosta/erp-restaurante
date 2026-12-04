"use client";

import { useState } from "react";
import { Bike, Copy, ExternalLink, MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Campo } from "@/components/ui/campo";
import { Switch } from "@/components/ui/controles";
import { Input } from "@/components/ui/input";
import { formData, useAcao } from "@/hooks/use-acao";
import { centavosParaTexto, reais } from "@/lib/formato";
import { useConfirmar } from "@/components/providers/providers";
import { removerBairro, salvarBairro, salvarDelivery } from "../config-actions";
import type { DadosDelivery } from "../queries";
import { gerarSlug } from "../regras";

export function AbaDelivery({ dados }: { dados: DadosDelivery }) {
  const [ativo, setAtivo] = useState(dados.deliveryAtivo);
  const [slug, setSlug] = useState(dados.slug ?? gerarSlug(dados.nome));
  const [minimo, setMinimo] = useState(dados.pedidoMinimo ? centavosParaTexto(dados.pedidoMinimo) : "");
  const [preparo, setPreparo] = useState(String(dados.tempoPreparo));
  const [salvo, setSalvo] = useState(dados.slug);
  const { executar, pendente, erros, limparErro } = useAcao(salvarDelivery, {
    aoSucesso: (d) => d && setSalvo(d.slug),
  });
  const link = salvo ? `${typeof window === "undefined" ? "" : window.location.origin}/menu/${salvo}` : null;

  function salvar(e: React.FormEvent) {
    e.preventDefault();
    void executar(formData({ deliveryAtivo: ativo, slug, pedidoMinimo: minimo, tempoPreparo: preparo }));
  }

  return (
    <div className="grid gap-4">
      <Card>
        <CardHeader
          icone={<Bike />}
          titulo="Cardápio digital e delivery"
          descricao="Seus clientes pedem pelo link e o pedido cai direto no quadro de pedidos."
          acao={<Badge tom={dados.deliveryAtivo ? "success" : "neutral"} ponto>{dados.deliveryAtivo ? "Recebendo pedidos" : "Pausado"}</Badge>}
        />
        <form onSubmit={salvar} className="grid gap-4 px-5 pb-5" noValidate>
          <div className="flex items-start justify-between gap-3 rounded-lg border p-3.5">
            <div>
              <p className="text-[13px] font-medium">Receber pedidos pela internet</p>
              <p className="text-xs text-muted-foreground">Desligado, o cardápio continua no ar só para consulta.</p>
            </div>
            <Switch checked={ativo} onCheckedChange={setAtivo} aria-label="Receber pedidos pela internet" />
          </div>
          <Campo rotulo="Endereço do cardápio" htmlFor="slug" erro={erros.slug} dica="Letras, números e hífen. Mudar o endereço desativa o link antigo.">
            <Input
              id="slug"
              value={slug}
              onChange={(e) => {
                setSlug(e.target.value.toLowerCase());
                limparErro("slug");
              }}
              invalido={Boolean(erros.slug)}
              icone={<span className="text-xs text-muted-foreground">/menu/</span>}
            />
          </Campo>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo rotulo="Pedido mínimo" htmlFor="minimo" erro={erros.pedidoMinimo} opcional dica="Sem contar a entrega.">
              <Input id="minimo" inputMode="decimal" placeholder="0,00" value={minimo} onChange={(e) => setMinimo(e.target.value)} icone={<span className="text-xs">R$</span>} />
            </Campo>
            <Campo rotulo="Tempo de preparo" htmlFor="preparo" erro={erros.tempoPreparo} dica="Somado ao tempo de cada bairro.">
              <Input
                id="preparo"
                inputMode="numeric"
                value={preparo}
                onChange={(e) => setPreparo(e.target.value.replace(/\D/g, ""))}
                sufixo={<span className="mr-2 text-xs text-muted-foreground">min</span>}
              />
            </Campo>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" carregando={pendente}>
              Salvar
            </Button>
            {link && (
              <>
                <Button
                  type="button"
                  variante="secondary"
                  onClick={() => navigator.clipboard.writeText(link).then(() => toast.success("Link copiado"))}
                >
                  <Copy /> Copiar link
                </Button>
                <a href={link} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center gap-2 rounded-lg px-3.5 text-sm text-muted-foreground hover:bg-accent hover:text-foreground">
                  <ExternalLink className="size-4" /> Abrir cardápio
                </a>
              </>
            )}
          </div>
          {link && <p className="text-xs text-muted-foreground break-all">{link}</p>}
          {dados.pedidosOnline30d > 0 && (
            <p className="text-xs text-muted-foreground">{dados.pedidosOnline30d} pedidos pelo cardápio digital nos últimos 30 dias.</p>
          )}
        </form>
      </Card>

      <Bairros bairros={dados.bairros} />
    </div>
  );
}

type Bairro = DadosDelivery["bairros"][number];

function Bairros({ bairros }: { bairros: Bairro[] }) {
  const [editando, setEditando] = useState<string | null>(null);
  const confirmar = useConfirmar();
  const remover = useAcao(removerBairro);
  return (
    <Card>
      <CardHeader icone={<MapPin />} titulo="Bairros atendidos" descricao="O cliente escolhe o bairro e já vê a taxa e o tempo de entrega." />
      <div className="grid gap-2 px-5 pb-5">
        {bairros.length === 0 && <p className="text-[13px] text-muted-foreground">Nenhum bairro ainda. Adicione o primeiro abaixo.</p>}
        <ul className="grid gap-1.5">
          {bairros.map((b) =>
            editando === b.id ? (
              <li key={b.id}>
                <FormBairro bairro={b} aoTerminar={() => setEditando(null)} />
              </li>
            ) : (
              <li key={b.id} className="flex items-center gap-3 rounded-lg border px-3 py-2 text-[13px]">
                <span className="flex-1 font-medium">{b.nome}</span>
                <span className="tabular-nums">{b.taxa ? reais(b.taxa) : "Grátis"}</span>
                <span className="w-16 text-right text-muted-foreground tabular-nums">+{b.tempoMin} min</span>
                <Button tamanho="icon-xs" variante="ghost" aria-label={`Editar ${b.nome}`} onClick={() => setEditando(b.id)}>
                  <Pencil />
                </Button>
                <Button
                  tamanho="icon-xs"
                  variante="danger-ghost"
                  aria-label={`Remover ${b.nome}`}
                  onClick={async () => {
                    if (await confirmar({ titulo: `Remover ${b.nome}?`, descricao: "Clientes desse bairro não poderão mais pedir.", confirmar: "Remover", perigo: true })) {
                      void remover.executar(formData({ id: b.id }));
                    }
                  }}
                >
                  <Trash2 />
                </Button>
              </li>
            ),
          )}
        </ul>
        <FormBairro key={bairros.length} />
      </div>
    </Card>
  );
}

function FormBairro({ bairro, aoTerminar }: { bairro?: Bairro; aoTerminar?: () => void }) {
  const [nome, setNome] = useState(bairro?.nome ?? "");
  const [taxa, setTaxa] = useState(bairro ? centavosParaTexto(bairro.taxa) : "");
  const [tempo, setTempo] = useState(String(bairro?.tempoMin ?? 20));
  const { executar, pendente, erros } = useAcao(salvarBairro, { aoSucesso: aoTerminar });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void executar(formData({ id: bairro?.id, nome, taxa, tempoMin: tempo }));
      }}
      className="flex flex-wrap items-start gap-2 rounded-lg bg-muted/40 p-2"
      noValidate
    >
      <Campo erro={erros.nome} className="min-w-40 flex-1">
        <Input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Bairro" aria-label="Bairro" invalido={Boolean(erros.nome)} />
      </Campo>
      <Input
        value={taxa}
        onChange={(e) => setTaxa(e.target.value)}
        placeholder="Taxa"
        inputMode="decimal"
        aria-label="Taxa de entrega"
        wrapperClassName="w-28"
        icone={<span className="text-xs">R$</span>}
      />
      <Input
        value={tempo}
        onChange={(e) => setTempo(e.target.value.replace(/\D/g, ""))}
        inputMode="numeric"
        aria-label="Tempo de entrega em minutos"
        wrapperClassName="w-24"
        sufixo={<span className="mr-2 text-xs text-muted-foreground">min</span>}
      />
      <Button type="submit" variante={bairro ? "primary" : "secondary"} carregando={pendente}>
        {bairro ? "Salvar" : (
          <>
            <Plus /> Adicionar
          </>
        )}
      </Button>
      {bairro && (
        <Button type="button" variante="ghost" onClick={aoTerminar}>
          Cancelar
        </Button>
      )}
    </form>
  );
}
