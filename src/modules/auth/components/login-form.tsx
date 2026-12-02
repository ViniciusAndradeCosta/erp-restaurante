"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Lock, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Campo } from "@/components/ui/campo";
import { Checkbox, Input, InputSenha } from "@/components/ui/input";
import { useAcao } from "@/hooks/use-acao";
import { entrar } from "../actions";
import { validarEmail } from "../regras";
import { AlertaErro, IconeValidacao } from "./campos-auth";

export function LoginForm({ emailInicial = "" }: { emailInicial?: string }) {
  const [email, setEmail] = useState(emailInicial);
  const [senha, setSenha] = useState("");
  const [tocado, setTocado] = useState({ email: false, senha: false });
  const [enviado, setEnviado] = useState(false);
  const [erroServidor, setErroServidor] = useState<string>();
  const refEmail = useRef<HTMLInputElement>(null);
  const refSenha = useRef<HTMLInputElement>(null);
  const { executar, pendente } = useAcao(entrar, { erroInline: true });

  const erroEmail = validarEmail(email);
  const erroSenha = senha ? undefined : "Informe sua senha";
  const mostrarEmail = (tocado.email || enviado) && erroEmail;
  const mostrarSenha = (tocado.senha || enviado) && erroSenha;

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setEnviado(true);
    setErroServidor(undefined);
    if (erroEmail) return refEmail.current?.focus();
    if (erroSenha) return refSenha.current?.focus();
    const r = await executar(new FormData(e.currentTarget));
    if (r && !r.ok) {
      setErroServidor(r.erro);
      setSenha("");
      refSenha.current?.focus();
    }
  }

  return (
    <form onSubmit={enviar} noValidate className="grid gap-4">
      {erroServidor && <AlertaErro>{erroServidor}</AlertaErro>}

      <Campo rotulo="E-mail" htmlFor="email" erro={mostrarEmail || undefined}>
        <Input
          ref={refEmail}
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder="voce@restaurante.com"
          icone={<Mail />}
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setErroServidor(undefined);
          }}
          onBlur={() => setTocado((t) => ({ ...t, email: true }))}
          invalido={Boolean(mostrarEmail)}
          sufixo={<IconeValidacao valido={tocado.email && !erroEmail} invalido={Boolean(mostrarEmail)} />}
          autoFocus
        />
      </Campo>

      <Campo
        rotulo="Senha"
        htmlFor="senha"
        erro={mostrarSenha || undefined}
        acao={
          <Link
            href={`/recuperar-senha${email && !erroEmail ? `?email=${encodeURIComponent(email)}` : ""}`}
            className="text-xs font-medium text-primary hover:underline"
          >
            Esqueci minha senha
          </Link>
        }
      >
        <InputSenha
          ref={refSenha}
          id="senha"
          name="senha"
          autoComplete="current-password"
          placeholder="Sua senha"
          icone={<Lock />}
          value={senha}
          onChange={(e) => {
            setSenha(e.target.value);
            setErroServidor(undefined);
          }}
          onBlur={() => setTocado((t) => ({ ...t, senha: true }))}
          invalido={Boolean(mostrarSenha)}
        />
      </Campo>

      <label className="flex w-fit cursor-pointer items-center gap-2 text-[13px] text-muted-foreground select-none">
        <Checkbox name="lembrar" defaultChecked />
        Lembrar-me por 30 dias
      </label>

      <Button type="submit" tamanho="lg" carregando={pendente} className="mt-1 w-full">
        {pendente ? "Entrando…" : "Entrar"}
      </Button>
    </form>
  );
}
