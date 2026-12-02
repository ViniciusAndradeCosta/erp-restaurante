import type { Metadata } from "next";
import { KeyRound } from "lucide-react";
import { RecuperarForm } from "@/modules/auth/components/senha-forms";

export const metadata: Metadata = { title: "Recuperar senha" };

export default async function RecuperarSenha({ searchParams }: { searchParams: Promise<{ email?: string }> }) {
  const { email } = await searchParams;
  return (
    <div className="grid gap-6">
      <div>
        <span className="mb-4 flex size-11 items-center justify-center rounded-xl bg-primary-soft text-primary">
          <KeyRound className="size-5" />
        </span>
        <h1 className="text-2xl font-semibold tracking-tight">Esqueceu a senha?</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Informe o e-mail da sua conta e enviaremos um link para criar uma nova senha.
        </p>
      </div>
      <RecuperarForm emailInicial={email} />
    </div>
  );
}
