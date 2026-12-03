"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Armchair, LoaderCircle, Plus, Receipt, Settings2, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Segmentado } from "@/components/ui/controles";
import { EmptyState } from "@/components/ui/feedback";
import { PageHeader } from "@/components/ui/kpi";
import { tomSolido } from "@/components/ui/estilos";
import { formData, useAcao } from "@/hooks/use-acao";
import { plural, reais } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { abrirMesa } from "@/modules/vendas/actions";
import { SITUACAO_MESA, STATUS_PEDIDO, situacaoMesa, type SituacaoMesa } from "@/modules/vendas/regras";
import { TempoPedido, useAgora } from "@/modules/vendas/components/tempo";
import type { MesaMapa } from "../queries";
import { GerenciarMesasDialog } from "./gerenciar-mesas-dialog";

type Filtro = "todas" | SituacaoMesa;
const SEM_AREA = "__sem_area__";

export function MapaMesas({
  mesas,
  agoraServidor,
  podeGerenciar,
}: {
  mesas: MesaMapa[];
  agoraServidor: number;
  podeGerenciar: boolean;
}) {
  const router = useRouter();
  const agora = useAgora(agoraServidor);
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const [area, setArea] = useState("todas");
  const [gerenciar, setGerenciar] = useState(false);
  const [abrindo, setAbrindo] = useState<string | null>(null);
  const { executar } = useAcao(abrirMesa, {
    silencioso: true,
    aoSucesso: (d) => d && router.push(`/app/pedidos/${d.id}`),
  });

  // O salão muda o tempo todo (garçons em outros aparelhos): atualiza sozinho enquanto a tela está visível.
  useEffect(() => {
    const t = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 20_000);
    return () => clearInterval(t);
  }, [router]);

  const contagem = useMemo(() => {
    const c = { todas: mesas.length, livre: 0, ocupada: 0, conta: 0 };
    for (const m of mesas) c[situacaoMesa(m.comanda)]++;
    return c;
  }, [mesas]);
  const areas = useMemo(() => [...new Set(mesas.map((m) => m.area ?? SEM_AREA))], [mesas]);
  const emAberto = mesas.reduce((s, m) => s + (m.comanda ? m.comanda.total - m.comanda.pago : 0), 0);
  const pessoas = mesas.reduce((s, m) => s + (m.comanda?.pessoas ?? 0), 0);

  const visiveis = mesas.filter(
    (m) =>
      (filtro === "todas" || situacaoMesa(m.comanda) === filtro) &&
      (area === "todas" || (m.area ?? SEM_AREA) === area),
  );
  // Com mais de uma área, o mapa fica agrupado (Salão, Varanda...).
  const grupos =
    areas.length > 1 && area === "todas"
      ? areas
          .map((a) => ({ area: a, mesas: visiveis.filter((m) => (m.area ?? SEM_AREA) === a) }))
          .filter((g) => g.mesas.length > 0)
      : [{ area: null, mesas: visiveis }];

  async function abrir(m: MesaMapa) {
    setAbrindo(m.id);
    const r = await executar(formData({ mesaId: m.id }));
    if (!r?.ok) setAbrindo(null);
  }

  const ocupadas = contagem.ocupada + contagem.conta;

  return (
    <div className="animate-enter">
      <PageHeader
        titulo="Mesas"
        descricao={
          mesas.length ? (
            <>
              <span className="tabular-nums">{ocupadas}</span> de <span className="tabular-nums">{mesas.length}</span>{" "}
              ocupadas
              {pessoas > 0 && <> · {plural(pessoas, "pessoa", "pessoas")}</>} ·{" "}
              <span className="tabular-nums">{reais(emAberto)}</span> em aberto
            </>
          ) : (
            "Mapa do salão com a comanda de cada mesa."
          )
        }
        acoes={
          podeGerenciar && mesas.length > 0 ? (
            <Button variante="secondary" onClick={() => setGerenciar(true)}>
              <Settings2 /> Gerenciar mesas
            </Button>
          ) : null
        }
      />

      {mesas.length === 0 ? (
        <div className="rounded-xl border border-dashed bg-card">
          <EmptyState
            icone={<Armchair />}
            titulo="Nenhuma mesa cadastrada"
            descricao={
              podeGerenciar
                ? "Cadastre as mesas do salão de uma vez (ex.: 1 a 12) e acompanhe a comanda de cada uma por aqui."
                : "Peça ao dono ou ao gerente para cadastrar as mesas do salão."
            }
          >
            {podeGerenciar && (
              <Button onClick={() => setGerenciar(true)}>
                <Plus /> Cadastrar mesas
              </Button>
            )}
          </EmptyState>
        </div>
      ) : (
        <>
          <div className="mb-5 flex flex-wrap items-center gap-2">
            <Segmentado
              rotulo="Situação das mesas"
              valor={filtro}
              aoMudar={setFiltro}
              opcoes={[
                { valor: "todas", rotulo: "Todas", contagem: contagem.todas },
                { valor: "livre", rotulo: "Livres", contagem: contagem.livre },
                { valor: "ocupada", rotulo: "Ocupadas", contagem: contagem.ocupada },
                { valor: "conta", rotulo: "Pediram a conta", contagem: contagem.conta },
              ]}
            />
            {areas.length > 1 && (
              <Segmentado
                rotulo="Área"
                valor={area}
                aoMudar={setArea}
                opcoes={[
                  { valor: "todas", rotulo: "Todas as áreas" },
                  ...areas.map((a) => ({ valor: a, rotulo: a === SEM_AREA ? "Sem área" : a })),
                ]}
              />
            )}
            <Legenda className="ml-auto max-sm:hidden" />
          </div>

          {visiveis.length === 0 ? (
            <p className="rounded-xl border border-dashed px-4 py-12 text-center text-[13px] text-muted-foreground">
              Nenhuma mesa nesta situação agora.
            </p>
          ) : (
            <div className="grid gap-6">
              {grupos.map((g) => (
                <section key={g.area ?? "todas"} aria-label={g.area ? nomeArea(g.area) : "Mesas"}>
                  {g.area && (
                    <h2 className="mb-2.5 flex items-center gap-2 text-[13px] font-semibold">
                      {nomeArea(g.area)}
                      <span className="font-normal text-muted-foreground tabular-nums">
                        {g.mesas.filter((m) => m.comanda).length}/{g.mesas.length}
                      </span>
                    </h2>
                  )}
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
                    {g.mesas.map((m) => (
                      <CartaoMesa key={m.id} mesa={m} agora={agora} abrindo={abrindo === m.id} aoAbrir={() => abrir(m)} />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </>
      )}

      {podeGerenciar && <GerenciarMesasDialog aberto={gerenciar} aoMudar={setGerenciar} mesas={mesas} />}
    </div>
  );
}

const nomeArea = (a: string) => (a === SEM_AREA ? "Sem área" : a);

function Legenda({ className }: { className?: string }) {
  return (
    <ul className={cn("flex items-center gap-3 text-xs text-muted-foreground", className)} aria-label="Legenda">
      {(Object.keys(SITUACAO_MESA) as SituacaoMesa[]).map((s) => (
        <li key={s} className="flex items-center gap-1.5">
          <span className={cn("size-2 rounded-full", tomSolido[SITUACAO_MESA[s].tom])} aria-hidden />
          {SITUACAO_MESA[s].rotulo}
        </li>
      ))}
    </ul>
  );
}

function CartaoMesa({
  mesa: m,
  agora,
  abrindo,
  aoAbrir,
}: {
  mesa: MesaMapa;
  agora: number;
  abrindo: boolean;
  aoAbrir: () => void;
}) {
  const situacao = situacaoMesa(m.comanda);
  const c = m.comanda;

  if (!c) {
    return (
      <button
        type="button"
        onClick={aoAbrir}
        disabled={abrindo}
        className={cn(
          "group flex min-h-36 flex-col rounded-xl border border-dashed bg-card/60 p-3.5 text-left transition-[border-color,background-color,box-shadow]",
          "outline-none hover:border-success/60 hover:bg-card hover:shadow-xs focus-visible:ring-2 focus-visible:ring-ring/50",
          "disabled:cursor-wait",
        )}
        aria-label={`Mesa ${m.numero}, livre. Abrir comanda`}
      >
        <div className="flex items-start justify-between gap-2">
          <NumeroMesa numero={m.numero} />
          <Badge tom="success" ponto>
            Livre
          </Badge>
        </div>
        <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
          <Users className="size-3" aria-hidden /> {plural(m.lugares, "lugar", "lugares")}
        </p>
        <span className="mt-auto flex items-center gap-1.5 pt-3 text-[13px] font-medium text-muted-foreground transition-colors group-hover:text-success-soft-foreground">
          {abrindo ? <LoaderCircle className="size-4 animate-spin" /> : <Plus className="size-4" />}
          {abrindo ? "Abrindo comanda..." : "Abrir comanda"}
        </span>
      </button>
    );
  }

  const status = STATUS_PEDIDO[c.status];
  const restante = c.total - c.pago;
  return (
    <Link
      href={`/app/pedidos/${c.id}`}
      className={cn(
        "group relative flex min-h-36 flex-col overflow-hidden rounded-xl border bg-card p-3.5 shadow-xs outline-none",
        "transition-[box-shadow,border-color,transform] hover:-translate-y-px hover:border-input hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring/50",
        situacao === "conta" && "border-warning/50",
      )}
      aria-label={`Mesa ${m.numero}, ${SITUACAO_MESA[situacao].rotulo.toLowerCase()}, comanda ${c.numero}, ${reais(restante)} a receber`}
    >
      <span className={cn("absolute inset-x-0 top-0 h-1", tomSolido[SITUACAO_MESA[situacao].tom])} aria-hidden />
      <div className="flex items-start justify-between gap-2">
        <NumeroMesa numero={m.numero} />
        {situacao === "conta" ? (
          <Badge tom="warning">
            <Receipt className="size-3" /> Conta
          </Badge>
        ) : (
          <TempoPedido desde={c.criadoEm} agora={agora} className="-mr-1.5" />
        )}
      </div>
      <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
        <span className="tabular-nums">#{c.numero}</span>
        {c.pessoas ? (
          <span className="flex items-center gap-1">
            <Users className="size-3" aria-hidden />
            {c.pessoas}
          </span>
        ) : null}
        <span className="flex items-center gap-1">
          <span className={cn("size-1.5 rounded-full", tomSolido[status.tom])} aria-hidden />
          {c.itens ? status.rotulo : "Sem itens"}
        </span>
      </p>
      <div className="mt-auto pt-3">
        <p className="text-lg leading-tight font-semibold tracking-tight tabular-nums">{reais(restante)}</p>
        <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
          {c.pago > 0 ? `${reais(c.pago)} já pago` : plural(c.itens, "item", "itens")}
          {c.outras > 0 && ` · +${plural(c.outras, "comanda", "comandas")}`}
          {!m.ativa && " · fora do mapa"}
        </p>
      </div>
    </Link>
  );
}

function NumeroMesa({ numero }: { numero: number }) {
  return (
    <p className="flex items-baseline gap-1.5">
      <span className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Mesa</span>
      <span className="text-2xl leading-none font-semibold tracking-tight tabular-nums">{numero}</span>
    </p>
  );
}
