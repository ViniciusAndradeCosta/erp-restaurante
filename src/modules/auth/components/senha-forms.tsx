"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Lock, Mail, MailCheck, TerminalSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Campo } from "@/components/ui/campo";
import { Input, InputSenha } from "@/components/ui/input";
import { useAcao } from "@/hooks/use-acao";
import { redefinirSenha, solicitarRedefinicao } from "../actions";
import { validarEmail, validarNovaSenha } from "../regras";
import { AlertaErro, MedidorSenha } from "./campos-auth";

export function RecuperarForm({ emailInicial = "" }: { emailInicial?: string }) {
  const [email, setEmail] = useState(emailInicial);
  const [tocado, setTocado] = useState(false);
  const [enviadoPara, setEnviadoPara] = useState<string>();
  const [linkDev, setLinkDev] = useState<string>();
  const { executar, pendente } = useAcao(solicitarRedefinicao, {
    silencioso: true,
    aoSucesso: (d) => setLinkDev(d?.linkDev),
  });
  const erro = validarEmail(email);

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setTocado(true);
    if (erro) return;
    const r = await executar(new FormData(e.currentTarget));
    if (r?.ok) setEnviadoPara(email.trim());
  }

  if (enviadoPara) {
    return (
      <div className="grid gap-5 animate-enter">
        <div className="flex size-12 items-center justify-center rounded-xl bg-success-soft text-success">
          <MailCheck className="size-6" />
        </div>
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Confira seu e-mail</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Se houver uma conta para <strong className="font-medium text-foreground">{enviadoPara}</strong>, você vai
            receber um link para criar uma nova senha. Ele vale por 60 minutos.
          </p>
        </div>
        {linkDev && (
          <div className="rounded-lg border border-dashed bg-muted/50 p-3 text-xs">
            <p className="mb-1 flex items-center gap-1.5 font-medium text-foreground">
              <TerminalSquare className="size-3.5" /> Ambiente de desenvolvimento
            </p>
            <p className="text-muted-foreground">
              Ainda não há provedor de e-mail configurado. O link também foi impresso no terminal:
            </p>
            <Link href={linkDev} className="mt-1 block truncate font-medium text-primary hover:underline">
              {linkDev}
            </Link>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <Button variante="secondary" onClick={() => setEnviadoPara(undefined)}>
            Usar outro e-mail
          </Button>
          <Button asChild variante="ghost">
            <Link href="/entrar">
              <ArrowLeft /> Voltar para o login
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={enviar} noValidate className="grid gap-4">
      <Campo rotulo="E-mail da conta" htmlFor="email" erro={(tocado && erro) || undefined}>
        <Input
          id="email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="voce@restaurante.com"
          icone={<Mail />}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          onBlur={() => setTocado(true)}
          invalido={Boolean(tocado && erro)}
          autoFocus
        />
      </Campo>
      <Button type="submit" tamanho="lg" carregando={pendente} className="w-full">
        Enviar link de redefinição
      </Button>
      <Link href="/entrar" className="flex items-center justify-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Voltar para o login
      </Link>
    </form>
  );
}

export function RedefinirForm({ token }: { token: string }) {
  const [senha, setSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [tocado, setTocado] = useState({ senha: false, confirmacao: false });
  const [erroServidor, setErroServidor] = useState<string>();
  const { executar, pendente } = useAcao(redefinirSenha, { erroInline: true });
  const erroSenha = validarNovaSenha(senha);
  const erroConf = confirmacao !== senha ? "As senhas não conferem" : undefined;

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setTocado({ senha: true, confirmacao: true });
    if (erroSenha || erroConf) return;
    const r = await executar(new FormData(e.currentTarget));
    if (r && !r.ok) setErroServidor(r.erro);
  }

  return (
    <form onSubmit={enviar} noValidate className="grid gap-4">
      {erroServidor && <AlertaErro>{erroServidor}</AlertaErro>}
      <input type="hidden" name="token" value={token} />
      <Campo rotulo="Nova senha" htmlFor="senha" erro={(tocado.senha && erroSenha) || undefined}>
        <InputSenha
          id="senha"
          name="senha"
          autoComplete="new-password"
          icone={<Lock />}
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          onBlur={() => setTocado((t) => ({ ...t, senha: true }))}
          invalido={Boolean(tocado.senha && erroSenha)}
          autoFocus
        />
      </Campo>
      <MedidorSenha senha={senha} />
      <Campo rotulo="Confirme a nova senha" htmlFor="confirmacao" erro={(tocado.confirmacao && erroConf) || undefined}>
        <InputSenha
          id="confirmacao"
          name="confirmacao"
          autoComplete="new-password"
          icone={<Lock />}
          value={confirmacao}
          onChange={(e) => setConfirmacao(e.target.value)}
          onBlur={() => setTocado((t) => ({ ...t, confirmacao: true }))}
          invalido={Boolean(tocado.confirmacao && erroConf)}
        />
      </Campo>
      <Button type="submit" tamanho="lg" carregando={pendente} className="w-full">
        Salvar nova senha e entrar
      </Button>
    </form>
  );
}
