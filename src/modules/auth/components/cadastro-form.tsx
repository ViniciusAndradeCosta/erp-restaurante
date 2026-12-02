"use client";

import { useState } from "react";
import { Lock, Mail, Store, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Campo } from "@/components/ui/campo";
import { Input, InputSenha } from "@/components/ui/input";
import { useAcao } from "@/hooks/use-acao";
import { cadastrar } from "../actions";
import { validarEmail, validarNovaSenha } from "../regras";
import { AlertaErro, IconeValidacao, MedidorSenha } from "./campos-auth";

type Campos = "restaurante" | "nome" | "email" | "senha";

export function CadastroForm() {
  const [valores, setValores] = useState<Record<Campos, string>>({ restaurante: "", nome: "", email: "", senha: "" });
  const [tocado, setTocado] = useState<Partial<Record<Campos, boolean>>>({});
  const [enviado, setEnviado] = useState(false);
  const [erroServidor, setErroServidor] = useState<string>();
  const { executar, pendente, erros: errosServidor } = useAcao(cadastrar, { erroInline: true });

  const erros: Record<Campos, string | undefined> = {
    restaurante: valores.restaurante.trim().length < 2 ? "Informe o nome do restaurante" : undefined,
    nome: valores.nome.trim().length < 2 ? "Informe seu nome" : undefined,
    email: validarEmail(valores.email),
    senha: validarNovaSenha(valores.senha),
  };
  const visivel = (c: Campos) => ((tocado[c] || enviado) && erros[c]) || errosServidor[c];

  const props = (c: Campos) => ({
    id: c,
    name: c,
    value: valores[c],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      setValores((v) => ({ ...v, [c]: e.target.value }));
      setErroServidor(undefined);
    },
    onBlur: () => setTocado((t) => ({ ...t, [c]: true })),
    invalido: Boolean(visivel(c)),
  });

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setEnviado(true);
    const primeiro = (Object.keys(erros) as Campos[]).find((c) => erros[c]);
    if (primeiro) return document.getElementById(primeiro)?.focus();
    const r = await executar(new FormData(e.currentTarget));
    if (r && !r.ok) setErroServidor(r.erro);
  }

  return (
    <form onSubmit={enviar} noValidate className="grid gap-4">
      {erroServidor && <AlertaErro>{erroServidor}</AlertaErro>}
      <Campo rotulo="Nome do restaurante" htmlFor="restaurante" erro={visivel("restaurante") || undefined}>
        <Input {...props("restaurante")} placeholder="Ex.: Cantina da Praça" icone={<Store />} autoComplete="organization" autoFocus />
      </Campo>
      <Campo rotulo="Seu nome" htmlFor="nome" erro={visivel("nome") || undefined}>
        <Input {...props("nome")} placeholder="Como devemos te chamar?" icone={<UserRound />} autoComplete="name" />
      </Campo>
      <Campo rotulo="E-mail de trabalho" htmlFor="email" erro={visivel("email") || undefined}>
        <Input
          {...props("email")}
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="voce@restaurante.com"
          icone={<Mail />}
          sufixo={<IconeValidacao valido={tocado.email && !erros.email} invalido={Boolean(visivel("email"))} />}
        />
      </Campo>
      <Campo rotulo="Senha" htmlFor="senha" erro={visivel("senha") || undefined} dica="Mínimo de 8 caracteres. Misture letras, números e símbolos.">
        <InputSenha {...props("senha")} autoComplete="new-password" placeholder="Crie uma senha segura" icone={<Lock />} />
      </Campo>
      <MedidorSenha senha={valores.senha} />
      <Button type="submit" tamanho="lg" carregando={pendente} className="mt-1 w-full">
        {pendente ? "Criando seu restaurante…" : "Criar conta grátis"}
      </Button>
      <p className="text-center text-xs text-muted-foreground">
        14 dias grátis, sem cartão de crédito. Ao continuar você concorda com os Termos de Uso e a Política de Privacidade.
      </p>
    </form>
  );
}
