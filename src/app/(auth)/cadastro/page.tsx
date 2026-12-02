import type { Metadata } from "next";
import Link from "next/link";
import { BotaoDemo } from "@/modules/auth/components/botao-demo";
import { CadastroForm } from "@/modules/auth/components/cadastro-form";
import { Divisor } from "@/modules/auth/components/campos-auth";

export const metadata: Metadata = { title: "Criar conta" };

export default function Cadastro() {
  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Crie sua conta</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Configure seu restaurante em minutos. 14 dias grátis, sem cartão.
        </p>
      </div>

      <CadastroForm />

      <Divisor>prefere explorar antes?</Divisor>
      <BotaoDemo variante="simples" />

      <p className="text-center text-sm text-muted-foreground">
        Já tem conta?{" "}
        <Link href="/entrar" className="font-medium text-primary hover:underline">
          Entrar
        </Link>
      </p>
    </div>
  );
}
