"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Armchair, Bell, Bike, Building2, Crown, Keyboard, Lock, Mail, Palette, Percent, Phone, UserPlus, UsersRound } from "lucide-react";
import { toast } from "sonner";
import { useRecurso } from "@/components/layout/shell-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Campo } from "@/components/ui/campo";
import { SeletorTema, Switch } from "@/components/ui/controles";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Avatar, Kbd, Progresso } from "@/components/ui/feedback";
import { Input, InputSenha, Select } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/kpi";
import { formData, useAcao } from "@/hooks/use-acao";
import { data, formatarCnpj, formatarTelefone, reais } from "@/lib/formato";
import { ROTULO_PAPEL } from "@/lib/papeis";
import { cn } from "@/lib/utils";
import { AbaDelivery } from "@/modules/delivery/components/aba-delivery";
import type { DadosDelivery } from "@/modules/delivery/queries";
import { AbaNotificacoes } from "@/modules/notificacoes/components/aba-notificacoes";
import type { DadosNotificacoes } from "@/modules/notificacoes/queries";
import { CartoesPlanos } from "@/modules/planos/components/cartoes-planos";
import type { PlanoVitrine } from "@/modules/planos/recursos";
import { TAXAS_SERVICO } from "@/modules/vendas/regras";
import { adicionarMembro, alternarMembro, atualizarRestaurante } from "../actions";
import type { DadosConfiguracoes } from "../queries";

type Aba = "restaurante" | "delivery" | "equipe" | "notificacoes" | "assinatura" | "aparencia";

const ABAS: { id: Aba; rotulo: string; icone: React.ReactNode }[] = [
  { id: "restaurante", rotulo: "Restaurante", icone: <Building2 /> },
  { id: "delivery", rotulo: "Cardápio digital", icone: <Bike /> },
  { id: "equipe", rotulo: "Equipe", icone: <UsersRound /> },
  { id: "notificacoes", rotulo: "Notificações", icone: <Bell /> },
  { id: "assinatura", rotulo: "Assinatura", icone: <Crown /> },
  { id: "aparencia", rotulo: "Aparência e atalhos", icone: <Palette /> },
];

const STATUS: Record<string, { rotulo: string; tom: "success" | "info" | "danger" | "neutral" }> = {
  ATIVA: { rotulo: "Ativa", tom: "success" },
  TRIAL: { rotulo: "Teste grátis", tom: "info" },
  INADIMPLENTE: { rotulo: "Pagamento pendente", tom: "danger" },
  CANCELADA: { rotulo: "Cancelada", tom: "neutral" },
};

export function AbasConfiguracoes({
  dados,
  notificacoes,
  delivery,
  abaInicial,
  usuarioId,
  agora,
}: {
  dados: DadosConfiguracoes;
  notificacoes: DadosNotificacoes;
  delivery: DadosDelivery;
  abaInicial: Aba;
  usuarioId: string;
  agora: number;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [aba, setAba] = useState<Aba>(abaInicial);

  function trocar(a: Aba) {
    setAba(a);
    router.replace(`${pathname}?aba=${a}`, { scroll: false });
  }

  return (
    <div className="animate-enter">
      <PageHeader titulo="Configurações" descricao="Dados da empresa, equipe, notificações, assinatura e preferências." />
      <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
        <nav className="flex gap-1 overflow-x-auto lg:flex-col" aria-label="Seções de configuração">
          {ABAS.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => trocar(a.id)}
              aria-current={aba === a.id ? "page" : undefined}
              className={cn(
                "flex shrink-0 items-center gap-2.5 rounded-md px-3 py-2 text-left text-[13px] font-medium transition-colors [&_svg]:size-4",
                aba === a.id
                  ? "bg-card text-foreground shadow-xs ring-1 ring-border dark:bg-accent [&_svg]:text-primary"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground",
              )}
            >
              {a.icone}
              {a.rotulo}
            </button>
          ))}
        </nav>
        <div className="min-w-0 animate-enter" key={aba}>
          {aba === "restaurante" && <AbaRestaurante dados={dados} />}
          {aba === "delivery" && <AbaDelivery dados={delivery} />}
          {aba === "equipe" && <AbaEquipe dados={dados} usuarioId={usuarioId} />}
          {aba === "notificacoes" && <AbaNotificacoes dados={notificacoes} />}
          {aba === "assinatura" && <AbaAssinatura dados={dados} agora={agora} />}
          {aba === "aparencia" && <AbaAparencia />}
        </div>
      </div>
    </div>
  );
}

function AbaRestaurante({ dados }: { dados: DadosConfiguracoes }) {
  const r = dados.restaurante;
  const [cnpj, setCnpj] = useState(r?.cnpj ? formatarCnpj(r.cnpj) : "");
  const [telefone, setTelefone] = useState(r?.telefone ?? "");
  const lucroPrato = useRecurso("lucro_prato").liberado;
  const { onSubmit, pendente, erros, limparErro } = useAcao(atualizarRestaurante);
  return (
    <Card>
      <CardHeader icone={<Building2 />} titulo="Dados do restaurante" descricao="Aparecem nos comprovantes e na sua conta." />
      <form onSubmit={onSubmit} className="grid gap-4 px-5 pb-5" noValidate>
        <Campo rotulo="Nome do restaurante" htmlFor="nome-rest" erro={erros.nome}>
          <Input id="nome-rest" name="nome" defaultValue={r?.nome} invalido={Boolean(erros.nome)} onChange={() => limparErro("nome")} />
        </Campo>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo="CNPJ" htmlFor="cnpj" erro={erros.cnpj} opcional>
            <Input
              id="cnpj"
              name="cnpj"
              inputMode="numeric"
              placeholder="00.000.000/0000-00"
              value={cnpj}
              onChange={(e) => {
                setCnpj(formatarCnpj(e.target.value));
                limparErro("cnpj");
              }}
              invalido={Boolean(erros.cnpj)}
              className="tabular-nums"
            />
          </Campo>
          <Campo rotulo="Telefone" htmlFor="telefone-rest" erro={erros.telefone} opcional>
            <Input
              id="telefone-rest"
              name="telefone"
              inputMode="tel"
              icone={<Phone />}
              placeholder="(11) 3000-0000"
              value={telefone}
              onChange={(e) => {
                setTelefone(formatarTelefone(e.target.value));
                limparErro("telefone");
              }}
              invalido={Boolean(erros.telefone)}
              className="tabular-nums"
            />
          </Campo>
        </div>
        <div className="grid gap-4 border-t pt-4 sm:grid-cols-2">
          <Campo
            rotulo={
              <span className="flex items-center gap-1.5">
                <Armchair className="size-3.5 text-muted-foreground" /> Taxa de serviço nas mesas
              </span>
            }
            htmlFor="taxa-servico"
            erro={erros.taxaServico}
            dica="Entra sozinha nas comandas de mesa. O garçom retira se o cliente pedir."
          >
            <Select id="taxa-servico" name="taxaServico" defaultValue={String(r?.taxaServico ?? 0)}>
              {TAXAS_SERVICO.map((t) => (
                <option key={t} value={t}>
                  {t ? `${t}%` : "Não cobrar"}
                </option>
              ))}
            </Select>
          </Campo>
          {lucroPrato && (
            <Campo
              rotulo="Meta de CMV"
              htmlFor="meta-cmv"
              erro={erros.metaCmv}
              dica="Custo dos insumos ÷ preço de venda. Pratos acima da meta aparecem com margem baixa."
            >
              <Input
                id="meta-cmv"
                name="metaCmv"
                type="number"
                inputMode="numeric"
                min={15}
                max={70}
                defaultValue={r?.metaCmv ?? 35}
                sufixo={<Percent className="size-3.5" />}
                invalido={Boolean(erros.metaCmv)}
                onChange={() => limparErro("metaCmv")}
                className="tabular-nums"
              />
            </Campo>
          )}
        </div>
        <div className="flex justify-end border-t pt-4">
          <Button type="submit" carregando={pendente}>
            Salvar alterações
          </Button>
        </div>
      </form>
    </Card>
  );
}

function AbaEquipe({ dados, usuarioId }: { dados: DadosConfiguracoes; usuarioId: string }) {
  const [convite, setConvite] = useState(false);
  const [, iniciar] = useTransition();
  const limite = dados.restaurante?.assinatura?.plano.limiteUsuarios ?? 3;
  const ativos = dados.usuarios.filter((u) => u.ativo).length;

  function alternar(id: string) {
    iniciar(async () => {
      const r = await alternarMembro(formData({ id }));
      if (r.ok) toast.success(r.mensagem);
      else toast.error(r.erro);
    });
  }

  return (
    <Card>
      <CardHeader
        icone={<UsersRound />}
        titulo="Equipe"
        descricao="Cada pessoa tem login próprio e vê só o que a função permite."
        acao={
          <Button tamanho="sm" onClick={() => setConvite(true)}>
            <UserPlus /> Adicionar pessoa
          </Button>
        }
      />
      <div className="px-5 pb-3">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>
            <span className="font-medium text-foreground tabular-nums">{ativos}</span> de {limite} usuários do plano
          </span>
          {ativos >= limite && <Badge tom="warning">Limite atingido</Badge>}
        </div>
        <Progresso className="mt-2" valor={ativos} max={limite} tom={ativos >= limite ? "warning" : "primary"} rotulo="Usuários do plano" />
      </div>
      <ul className="divide-y border-t">
        {dados.usuarios.map((u) => (
          <li key={u.id} className={cn("flex items-center gap-3 px-5 py-3", !u.ativo && "opacity-60")}>
            <Avatar nome={u.nome} />
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 text-[13px] font-medium">
                {u.nome}
                {u.id === usuarioId && <Badge tom="primary">Você</Badge>}
              </p>
              <p className="truncate text-xs text-muted-foreground">{u.email.endsWith("@demo.invalid") ? "conta de demonstração" : u.email}</p>
            </div>
            <Badge>{ROTULO_PAPEL[u.papel]}</Badge>
            <Switch
              checked={u.ativo}
              disabled={u.id === usuarioId}
              onCheckedChange={() => alternar(u.id)}
              aria-label={u.ativo ? `Desativar acesso de ${u.nome}` : `Reativar acesso de ${u.nome}`}
            />
          </li>
        ))}
      </ul>
      <DialogConvite aberto={convite} aoMudar={setConvite} />
    </Card>
  );
}

function DialogConvite({ aberto, aoMudar }: { aberto: boolean; aoMudar: (v: boolean) => void }) {
  const { onSubmit, pendente, erros, limparErro } = useAcao(adicionarMembro, { aoSucesso: () => aoMudar(false) });
  return (
    <Dialog open={aberto} onOpenChange={aoMudar}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Adicionar pessoa à equipe</DialogTitle>
          <DialogDescription>Defina uma senha temporária e compartilhe com a pessoa.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-4" noValidate>
          <Campo rotulo="Nome" htmlFor="nome-membro" erro={erros.nome}>
            <Input id="nome-membro" name="nome" autoFocus invalido={Boolean(erros.nome)} onChange={() => limparErro("nome")} />
          </Campo>
          <Campo rotulo="E-mail de acesso" htmlFor="email-membro" erro={erros.email}>
            <Input id="email-membro" name="email" type="email" icone={<Mail />} invalido={Boolean(erros.email)} onChange={() => limparErro("email")} />
          </Campo>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo rotulo="Função" htmlFor="papel" erro={erros.papel}>
              <Select id="papel" name="papel" defaultValue="GARCOM">
                <option value="GERENTE">Gerente</option>
                <option value="CAIXA">Caixa</option>
                <option value="GARCOM">Garçom</option>
                <option value="COZINHA">Cozinha</option>
              </Select>
            </Campo>
            <Campo rotulo="Senha temporária" htmlFor="senha-membro" erro={erros.senha}>
              <InputSenha id="senha-membro" name="senha" icone={<Lock />} autoComplete="new-password" invalido={Boolean(erros.senha)} onChange={() => limparErro("senha")} />
            </Campo>
          </div>
          <DialogFooter>
            <Button type="button" variante="secondary" onClick={() => aoMudar(false)}>
              Cancelar
            </Button>
            <Button type="submit" carregando={pendente}>
              Adicionar à equipe
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const mailtoVendas = (assunto: string) => `mailto:vendas@comanda.app?subject=${encodeURIComponent(assunto)}`;

function AbaAssinatura({ dados, agora }: { dados: DadosConfiguracoes; agora: number }) {
  const a = dados.restaurante?.assinatura;
  const st = STATUS[a?.status ?? "CANCELADA"];
  const emTeste = a?.status === "TRIAL";
  const diasTrial = a?.fimTrial ? Math.max(0, Math.ceil((new Date(a.fimTrial).getTime() - agora) / 864e5)) : null;
  const demo = Boolean(dados.restaurante?.demo);

  // Sem cobrança online ainda: escolher ou trocar de plano é pelo time comercial.
  function botaoPlano(p: PlanoVitrine) {
    const atual = p.id === a?.plano.id;
    if (demo) {
      return (
        <Button asChild variante={p.destaque ? "primary" : "secondary"} className="w-full">
          <Link href="/cadastro">Criar conta e testar grátis</Link>
        </Button>
      );
    }
    if (atual && !emTeste) {
      return (
        <Button variante="secondary" className="w-full" disabled>
          Plano atual
        </Button>
      );
    }
    const rotulo = atual ? `Continuar no ${p.nome}` : emTeste ? `Escolher o ${p.nome}` : `Mudar para o ${p.nome}`;
    return (
      <Button asChild variante={atual || p.destaque ? "primary" : "secondary"} className="w-full">
        <a href={mailtoVendas(`Quero o plano ${p.nome} do Comanda ERP`)}>{rotulo}</a>
      </Button>
    );
  }

  return (
    <div className="grid gap-4">
      <Card>
        <CardHeader icone={<Crown />} titulo="Sua assinatura" />
        <div className="flex flex-wrap items-end justify-between gap-4 px-5 pb-5">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-lg font-semibold">
              Plano {a?.plano.nome ?? "—"} <Badge tom={st.tom} ponto>{st.rotulo}</Badge>
            </p>
            <p className="mt-1 text-[13px] text-muted-foreground">
              {a ? `${reais(a.plano.precoCentavos)}/mês · até ${a.plano.limiteUsuarios} usuários` : "Sem assinatura"}
            </p>
            {emTeste && a?.fimTrial && diasTrial !== null && (
              <p className="mt-2 max-w-xl text-[13px]">
                No teste, tudo do plano {a.plano.nome} fica liberado até {data(new Date(a.fimTrial))} (
                {diasTrial === 1 ? "1 dia" : `${diasTrial} dias`}). Depois, escolha o plano que combina com o seu restaurante.
              </p>
            )}
          </div>
          {!demo && (
            <Button asChild variante="secondary">
              <a href={mailtoVendas("Quero assinar o Comanda ERP")}>Falar com vendas</a>
            </Button>
          )}
        </div>
      </Card>
      <CartoesPlanos className="mt-2" planos={dados.planos} atualId={a?.plano.id} acao={botaoPlano} />
      <p className="text-xs text-muted-foreground">
        A cobrança recorrente online (Pix, boleto e cartão) chega na próxima versão. Até lá, a ativação e a troca de plano são
        feitas pelo time comercial.
      </p>
    </div>
  );
}

const ATALHOS: [string[], string][] = [
  [["Ctrl", "K"], "Abrir a busca global e as ações rápidas"],
  [["/"], "Abrir a busca global"],
  [["P"], "Novo pedido"],
  [["L"], "Novo lançamento financeiro"],
  [["Ctrl", "B"], "Recolher ou expandir o menu lateral"],
  [["Esc"], "Fechar janelas e gavetas"],
];

function AbaAparencia() {
  const financeiro = useRecurso("financeiro").liberado;
  const atalhos = financeiro ? ATALHOS : ATALHOS.filter(([teclas]) => teclas[0] !== "L");
  return (
    <div className="grid gap-4">
      <Card>
        <CardHeader icone={<Palette />} titulo="Tema" descricao="Claro, escuro ou automático, seguindo o sistema." />
        <div className="px-5 pb-5">
          <SeletorTema />
        </div>
      </Card>
      <Card>
        <CardHeader icone={<Keyboard />} titulo="Atalhos de teclado" descricao="Opere o sistema sem tirar as mãos do teclado." />
        <ul className="divide-y border-t">
          {atalhos.map(([teclas, descricao]) => (
            <li key={descricao} className="flex items-center justify-between gap-4 px-5 py-2.5 text-[13px]">
              <span>{descricao}</span>
              <span className="flex gap-1">
                {teclas.map((t) => (
                  <Kbd key={t}>{t}</Kbd>
                ))}
              </span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
