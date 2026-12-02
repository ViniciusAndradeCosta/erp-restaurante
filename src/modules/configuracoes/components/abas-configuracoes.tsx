"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Building2, Check, Crown, Keyboard, Lock, Mail, Palette, Phone, UserPlus, UsersRound } from "lucide-react";
import { toast } from "sonner";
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
import { adicionarMembro, alternarMembro, atualizarRestaurante } from "../actions";
import type { DadosConfiguracoes } from "../queries";

type Aba = "restaurante" | "equipe" | "assinatura" | "aparencia";

const ABAS: { id: Aba; rotulo: string; icone: React.ReactNode }[] = [
  { id: "restaurante", rotulo: "Restaurante", icone: <Building2 /> },
  { id: "equipe", rotulo: "Equipe", icone: <UsersRound /> },
  { id: "assinatura", rotulo: "Assinatura", icone: <Crown /> },
  { id: "aparencia", rotulo: "Aparência e atalhos", icone: <Palette /> },
];

const STATUS: Record<string, { rotulo: string; tom: "success" | "info" | "danger" | "neutral" }> = {
  ATIVA: { rotulo: "Ativa", tom: "success" },
  TRIAL: { rotulo: "Teste grátis", tom: "info" },
  INADIMPLENTE: { rotulo: "Pagamento pendente", tom: "danger" },
  CANCELADA: { rotulo: "Cancelada", tom: "neutral" },
};

export function AbasConfiguracoes({ dados, abaInicial, usuarioId, agora }: { dados: DadosConfiguracoes; abaInicial: Aba; usuarioId: string; agora: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const [aba, setAba] = useState<Aba>(abaInicial);

  function trocar(a: Aba) {
    setAba(a);
    router.replace(`${pathname}?aba=${a}`, { scroll: false });
  }

  return (
    <div className="animate-enter">
      <PageHeader titulo="Configurações" descricao="Dados da empresa, equipe, assinatura e preferências." />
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
          {aba === "equipe" && <AbaEquipe dados={dados} usuarioId={usuarioId} />}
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

function AbaAssinatura({ dados, agora }: { dados: DadosConfiguracoes; agora: number }) {
  const a = dados.restaurante?.assinatura;
  const st = STATUS[a?.status ?? "CANCELADA"];
  const diasTrial = a?.fimTrial ? Math.max(0, Math.ceil((new Date(a.fimTrial).getTime() - agora) / 864e5)) : null;
  return (
    <div className="grid gap-4">
      <Card>
        <CardHeader icone={<Crown />} titulo="Sua assinatura" />
        <div className="flex flex-wrap items-end justify-between gap-4 px-5 pb-5">
          <div>
            <p className="flex items-center gap-2 text-lg font-semibold">
              Plano {a?.plano.nome ?? "—"} <Badge tom={st.tom} ponto>{st.rotulo}</Badge>
            </p>
            <p className="mt-1 text-[13px] text-muted-foreground">
              {a ? `${reais(a.plano.precoCentavos)}/mês · até ${a.plano.limiteUsuarios} usuários` : "Sem assinatura"}
              {a?.status === "TRIAL" && diasTrial !== null && ` · teste termina em ${data(new Date(a.fimTrial!))} (${diasTrial} dias)`}
            </p>
          </div>
          <Button asChild variante="secondary">
            <a href="mailto:vendas@comanda.app?subject=Quero%20assinar%20o%20Comanda%20ERP">Falar com vendas</a>
          </Button>
        </div>
      </Card>
      <div className="grid gap-4 md:grid-cols-3">
        {dados.planos.map((p) => {
          const atual = p.id === a?.plano.id;
          return (
            <Card key={p.id} className={cn("p-5", atual && "ring-2 ring-primary")}>
              <div className="flex items-center justify-between">
                <p className="font-semibold">{p.nome}</p>
                {atual && <Badge tom="primary">Atual</Badge>}
              </div>
              <p className="mt-3 text-2xl font-semibold tracking-tight">
                {reais(p.preco)}
                <span className="text-sm font-normal text-muted-foreground">/mês</span>
              </p>
              <ul className="mt-4 grid gap-2 text-[13px] text-muted-foreground">
                <li className="flex items-center gap-2">
                  <Check className="size-3.5 text-success" /> Até {p.limiteUsuarios} usuários
                </li>
                <li className="flex items-center gap-2">
                  <Check className="size-3.5 text-success" /> Todos os módulos
                </li>
              </ul>
            </Card>
          );
        })}
      </div>
      <p className="text-xs text-muted-foreground">A cobrança recorrente online (Pix, boleto e cartão) chega na próxima versão. Até lá, a ativação é feita pelo time comercial.</p>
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
          {ATALHOS.map(([teclas, descricao]) => (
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
