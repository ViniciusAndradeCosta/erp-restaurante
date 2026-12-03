"use client";

import { useEffect, useState, useTransition } from "react";
import { Bell, BellRing, Eye, Mail, MessageCircle, Send, Smartphone, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useRecurso } from "@/components/layout/shell-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Campo } from "@/components/ui/campo";
import { Switch } from "@/components/ui/controles";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input, Select } from "@/components/ui/input";
import { formData, useAcao } from "@/hooks/use-acao";
import { formatarTelefone } from "@/lib/formato";
import { ConviteUpgrade } from "@/modules/planos/components/convite-upgrade";
import {
  enviarTesteNotificacoes,
  previaNotificacoes,
  removerInscricaoPush,
  salvarInscricaoPush,
  salvarNotificacoes,
} from "../actions";
import type { DadosNotificacoes } from "../queries";

const HORAS = [18, 19, 20, 21, 22, 23, 6, 7, 8, 9];
const rotuloHora = (h: number) => `${String(h).padStart(2, "0")}h${h < 12 ? " (resumo do dia anterior)" : ""}`;
const telefoneLegivel = (n: string) => (n.startsWith("55") && n.length >= 12 ? formatarTelefone(n.slice(2)) : `+${n}`);

export function AbaNotificacoes({ dados }: { dados: DadosNotificacoes }) {
  const basico = useRecurso("alertas_celular");
  const whatsapp = useRecurso("whatsapp");
  if (!basico.liberado) return <ConviteUpgrade recurso="alertas_celular" plano={basico.plano} />;
  return <Formulario dados={dados} whatsappLiberado={whatsapp.liberado} planoWhatsapp={whatsapp.plano} />;
}

function Formulario({
  dados,
  whatsappLiberado,
  planoWhatsapp,
}: {
  dados: DadosNotificacoes;
  whatsappLiberado: boolean;
  planoWhatsapp?: string;
}) {
  const c = dados.config;
  const [v, setV] = useState({
    resumoDiario: c.resumoDiario,
    horaResumo: c.horaResumo,
    alertas: c.alertas,
    porEmail: c.porEmail,
    noCelular: c.noCelular,
    porWhatsapp: whatsappLiberado && c.porWhatsapp,
    emails: c.emails.join(", "),
    whatsapps: c.whatsapps.map(telefoneLegivel).join(", "),
  });
  const mudar = <K extends keyof typeof v>(k: K, valor: (typeof v)[K]) => setV((a) => ({ ...a, [k]: valor }));
  const { executar, pendente, erros, limparErro } = useAcao(salvarNotificacoes);
  const teste = useAcao(enviarTesteNotificacoes);
  const [previa, setPrevia] = useState(false);

  function salvar(e: React.FormEvent) {
    e.preventDefault();
    void executar(formData({ ...v, porWhatsapp: whatsappLiberado && v.porWhatsapp }));
  }

  return (
    <form onSubmit={salvar} className="grid gap-4" noValidate>
      <Card>
        <CardHeader icone={<Bell />} titulo="O que receber" descricao="O resumo fecha o dia; os alertas chegam na hora em que algo acontece." />
        <div className="grid gap-4 px-5 pb-5">
          <Linha
            titulo="Resumo diário"
            descricao="Faturamento, pedidos, mais vendidos, estoque baixo e contas do dia seguinte."
            controle={<Switch checked={v.resumoDiario} onCheckedChange={(x) => mudar("resumoDiario", x)} aria-label="Resumo diário" />}
          >
            {v.resumoDiario && (
              <Select
                value={v.horaResumo}
                onChange={(e) => mudar("horaResumo", Number(e.target.value))}
                wrapperClassName="mt-2 w-64"
                aria-label="Horário do resumo"
              >
                {HORAS.map((h) => (
                  <option key={h} value={h}>
                    Enviar às {rotuloHora(h)}
                  </option>
                ))}
              </Select>
            )}
          </Linha>
          <Linha
            titulo="Alertas na hora"
            descricao="Estoque abaixo do mínimo, pedido atrasado, contas vencendo, caixa esquecido aberto e margem abaixo da meta. Vão para o celular e o WhatsApp."
            controle={<Switch checked={v.alertas} onCheckedChange={(x) => mudar("alertas", x)} aria-label="Alertas na hora" />}
          />
        </div>
      </Card>

      <Card>
        <CardHeader icone={<Send />} titulo="Por onde" descricao="Cada aviso sai uma vez só por canal." />
        <div className="grid gap-5 px-5 pb-5">
          <Linha
            icone={<Mail />}
            titulo="E-mail"
            descricao="Recebe o resumo diário."
            aviso={dados.servicos.email ? undefined : "O envio de e-mail ainda não foi ativado na plataforma."}
            controle={<Switch checked={v.porEmail} onCheckedChange={(x) => mudar("porEmail", x)} aria-label="Resumo por e-mail" />}
          >
            {v.porEmail && (
              <Campo erro={erros.emails} className="mt-2" dica="Separe por vírgula. Em branco, vai para o e-mail do dono.">
                <Input
                  name="emails"
                  value={v.emails}
                  placeholder={dados.emailDono ?? "dono@restaurante.com.br"}
                  onChange={(e) => {
                    mudar("emails", e.target.value);
                    limparErro("emails");
                  }}
                  invalido={Boolean(erros.emails)}
                  aria-label="E-mails que recebem o resumo"
                />
              </Campo>
            )}
          </Linha>

          <Linha
            icone={<Smartphone />}
            titulo="Celular"
            descricao="Notificação no celular ou no computador, como a de um aplicativo."
            controle={<Switch checked={v.noCelular} onCheckedChange={(x) => mudar("noCelular", x)} aria-label="Alertas no celular" />}
          >
            {v.noCelular && <Aparelhos dados={dados} />}
          </Linha>

          {whatsappLiberado ? (
            <Linha
              icone={<MessageCircle />}
              titulo="WhatsApp"
              descricao="Resumo e alertas no WhatsApp do dono e dos gerentes."
              aviso={dados.servicos.whatsapp ? undefined : "O envio por WhatsApp ainda não foi ativado na plataforma."}
              controle={<Switch checked={v.porWhatsapp} onCheckedChange={(x) => mudar("porWhatsapp", x)} aria-label="WhatsApp" />}
            >
              {v.porWhatsapp && (
                <Campo erro={erros.whatsapps} className="mt-2" dica="Até 3 números, com DDD, separados por vírgula.">
                  <Input
                    name="whatsapps"
                    inputMode="tel"
                    value={v.whatsapps}
                    placeholder="(11) 99999-8888"
                    onChange={(e) => {
                      mudar("whatsapps", e.target.value);
                      limparErro("whatsapps");
                    }}
                    invalido={Boolean(erros.whatsapps)}
                    aria-label="Números de WhatsApp"
                  />
                </Campo>
              )}
            </Linha>
          ) : (
            <ConviteUpgrade recurso="whatsapp" plano={planoWhatsapp} variante="compacto" />
          )}
        </div>
      </Card>

      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" carregando={pendente}>
          Salvar
        </Button>
        <Button type="button" variante="secondary" onClick={() => setPrevia(true)}>
          <Eye /> Ver prévia
        </Button>
        <Button
          type="button"
          variante="ghost"
          carregando={teste.pendente}
          disabled={dados.demo}
          title={dados.demo ? "Na demonstração os envios ficam desligados" : undefined}
          onClick={() => void teste.executar(new FormData())}
        >
          <Send /> Enviar teste agora
        </Button>
        {dados.demo && <span className="text-xs text-muted-foreground">Na demonstração nada é enviado: use a prévia.</span>}
      </div>

      {dados.envios.length > 0 && (
        <Card>
          <CardHeader titulo="Últimos envios" />
          <ul className="grid gap-1.5 px-5 pb-5 text-[13px]">
            {dados.envios.map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-3">
                <span className="truncate">{descreverChave(e.chave)}</span>
                <span className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
                  {new Date(e.enviadoEm).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}
                  <Badge tom={e.ok ? "success" : "danger"}>{e.ok ? e.canal.toLowerCase() : `falhou · ${e.canal.toLowerCase()}`}</Badge>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <DialogPrevia aberto={previa} aoMudar={setPrevia} />
    </form>
  );
}

function descreverChave(chave: string) {
  const [tipo, , dia] = chave.split(":");
  if (tipo === "resumo") return `Resumo diário de ${chave.slice(7).split("-").reverse().join("/")}`;
  const nomes: Record<string, string> = {
    estoque: "Alerta de estoque",
    atraso: "Pedido atrasado",
    caixa: "Caixa aberto",
    contas: "Contas do dia",
    margem: "Margem abaixo da meta",
  };
  return `${nomes[tipo] ?? "Alerta"}${tipo === "estoque" && dia ? ` · ${dia.split("-").reverse().join("/")}` : ""}`;
}

function Linha({
  icone,
  titulo,
  descricao,
  aviso,
  controle,
  children,
}: {
  icone?: React.ReactNode;
  titulo: string;
  descricao: string;
  aviso?: string;
  controle: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex gap-3">
      {icone && <span className="mt-0.5 text-muted-foreground [&_svg]:size-4">{icone}</span>}
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[13px] font-medium">{titulo}</p>
            <p className="text-xs leading-relaxed text-muted-foreground">{descricao}</p>
            {aviso && <p className="mt-0.5 text-xs text-warning-soft-foreground">{aviso}</p>}
          </div>
          {controle}
        </div>
        {children}
      </div>
    </div>
  );
}

// ---------- Aparelhos (Web Push) ----------

function chaveParaBytes(base64: string) {
  const b = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(b), (ch) => ch.charCodeAt(0));
}

function nomeDoAparelho() {
  const ua = navigator.userAgent;
  const so = /iPhone|iPad/.test(ua) ? "iPhone" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac/.test(ua) ? "Mac" : "Computador";
  const nav = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "navegador";
  return `${so} · ${nav}`;
}

type Estado = "carregando" | "sem-suporte" | "bloqueado" | "inativo" | "ativo";

function Aparelhos({ dados }: { dados: DadosNotificacoes }) {
  const [estado, setEstado] = useState<Estado>("carregando");
  const [endpoint, setEndpoint] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  const chave = dados.chavePublica;

  // Lê o estado do navegador (permissão e inscrição) depois de montar.
  useEffect(() => {
    let vivo = true;
    async function ler(): Promise<{ estado: Estado; endpoint: string | null }> {
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        return { estado: "sem-suporte", endpoint: null };
      }
      if (Notification.permission === "denied") return { estado: "bloqueado", endpoint: null };
      const reg = await navigator.serviceWorker.getRegistration("/sw.js");
      const sub = await reg?.pushManager.getSubscription();
      const ativo = sub && dados.aparelhos.some((a) => a.endpoint === sub.endpoint);
      return { estado: ativo ? "ativo" : "inativo", endpoint: sub?.endpoint ?? null };
    }
    ler()
      .catch(() => ({ estado: "inativo" as Estado, endpoint: null }))
      .then((r) => {
        if (!vivo) return;
        setEndpoint(r.endpoint);
        setEstado(r.estado);
      });
    return () => {
      vivo = false;
    };
  }, [dados.aparelhos]);

  function ativar() {
    iniciar(async () => {
      try {
        const permissao = await Notification.requestPermission();
        if (permissao !== "granted") {
          setEstado(permissao === "denied" ? "bloqueado" : "inativo");
          return void toast.error("Sem a permissão do navegador não dá para enviar alertas");
        }
        const reg = await navigator.serviceWorker.register("/sw.js");
        await navigator.serviceWorker.ready;
        const sub =
          (await reg.pushManager.getSubscription()) ??
          (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveParaBytes(chave) }));
        const json = sub.toJSON();
        const r = await salvarInscricaoPush(
          formData({ endpoint: sub.endpoint, p256dh: json.keys?.p256dh, auth: json.keys?.auth, aparelho: nomeDoAparelho() }),
        );
        if (!r.ok) return void toast.error(r.erro);
        setEndpoint(sub.endpoint);
        setEstado("ativo");
        toast.success(r.mensagem);
      } catch (e) {
        toast.error(`Não foi possível ativar: ${(e as Error).message}`);
      }
    });
  }

  function remover(a: { id: string; endpoint: string }) {
    iniciar(async () => {
      if (a.endpoint === endpoint) {
        const reg = await navigator.serviceWorker.getRegistration("/sw.js");
        await (await reg?.pushManager.getSubscription())?.unsubscribe().catch(() => {});
        setEndpoint(null);
        setEstado("inativo");
      }
      const r = await removerInscricaoPush(formData({ id: a.id }));
      if (r.ok) toast.success(r.mensagem);
      else toast.error(r.erro);
    });
  }

  return (
    <div className="mt-2 grid gap-2">
      {!chave ? (
        <p className="text-xs text-warning-soft-foreground">Os alertas no celular ainda não foram ativados na plataforma.</p>
      ) : estado === "sem-suporte" ? (
        <p className="text-xs text-muted-foreground">
          Este navegador não recebe notificações. No iPhone, primeiro adicione o Comanda à Tela de Início (Compartilhar › Adicionar à
          Tela de Início) e abra por lá.
        </p>
      ) : estado === "bloqueado" ? (
        <p className="text-xs text-warning-soft-foreground">
          As notificações estão bloqueadas neste navegador. Libere nas permissões do site e recarregue a página.
        </p>
      ) : estado === "ativo" ? (
        <p className="flex items-center gap-1.5 text-xs text-success">
          <BellRing className="size-3.5" /> Este aparelho recebe os alertas
        </p>
      ) : (
        <Button type="button" tamanho="sm" variante="soft" className="w-fit" carregando={pendente || estado === "carregando"} onClick={ativar}>
          <BellRing /> Receber alertas neste aparelho
        </Button>
      )}
      {dados.aparelhos.length > 0 && (
        <ul className="grid gap-1">
          {dados.aparelhos.map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-2 rounded-md bg-muted/40 px-2.5 py-1.5 text-xs">
              <span className="truncate">
                {a.aparelho ?? "Aparelho"} · {a.usuario}
                {a.endpoint === endpoint && <span className="text-muted-foreground"> (este)</span>}
              </span>
              <Button type="button" tamanho="icon-xs" variante="danger-ghost" aria-label="Parar de enviar para este aparelho" onClick={() => remover(a)}>
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ---------- Prévia ----------

type Previa = Awaited<ReturnType<typeof previaNotificacoes>>;

function DialogPrevia({ aberto, aoMudar }: { aberto: boolean; aoMudar: (v: boolean) => void }) {
  const [previa, setPrevia] = useState<Previa | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  useEffect(() => {
    if (!aberto) return;
    let vivo = true;
    previaNotificacoes()
      .then((p) => vivo && setPrevia(p))
      .catch(() => vivo && setErro("Não foi possível montar a prévia"));
    return () => {
      vivo = false;
    };
  }, [aberto]);
  return (
    <Dialog open={aberto} onOpenChange={aoMudar}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Prévia das notificações</DialogTitle>
          <DialogDescription>Com os números de agora. O resumo de verdade sai no horário escolhido.</DialogDescription>
        </DialogHeader>
        {erro ? (
          <p className="text-sm text-danger">{erro}</p>
        ) : !previa ? (
          <p className="text-sm text-muted-foreground">Montando…</p>
        ) : (
          <div className="grid gap-4">
            <div className="rounded-lg border p-3.5">
              <p className="mb-2 text-xs text-muted-foreground">Resumo · {previa.assunto}</p>
              <ul className="grid gap-1.5 text-[13px]">
                {previa.linhas.map((l) => (
                  <li key={l}>• {l}</li>
                ))}
              </ul>
            </div>
            <div>
              <p className="mb-2 text-xs text-muted-foreground">
                {previa.totalAlertas ? `Alertas em aberto (${previa.totalAlertas})` : "Nenhum alerta em aberto agora"}
              </p>
              <ul className="grid gap-1.5">
                {previa.alertas.map((a) => (
                  <li key={a.chave} className="rounded-lg bg-muted/50 px-3 py-2">
                    <p className="text-[13px] font-medium">{a.titulo}</p>
                    <p className="text-xs text-muted-foreground">{a.corpo}</p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
