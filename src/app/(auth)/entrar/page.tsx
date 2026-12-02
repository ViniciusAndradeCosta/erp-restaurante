import type { Metadata } from "next";
import Link from "next/link";
import { BotaoDemo } from "@/modules/auth/components/botao-demo";
import { Divisor } from "@/modules/auth/components/campos-auth";
import { LoginForm } from "@/modules/auth/components/login-form";

export const metadata: Metadata = { title: "Entrar" };

export default async function Entrar({ searchParams }: { searchParams: Promise<{ email?: string }> }) {
  const { email } = await searchParams;
  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Bem-vindo de volta</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">Entre para acompanhar seu restaurante em tempo real.</p>
      </div>

      <BotaoDemo />

      <Divisor>ou entre com seu e-mail</Divisor>

      <LoginForm emailInicial={email} />

      <p className="text-center text-sm text-muted-foreground">
        Ainda não tem conta?{" "}
        <Link href="/cadastro" className="font-medium text-primary hover:underline">
          Teste grátis por 14 dias
        </Link>
      </p>
    </div>
  );
}
