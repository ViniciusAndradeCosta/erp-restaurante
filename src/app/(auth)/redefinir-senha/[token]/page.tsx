import type { Metadata } from "next";
import Link from "next/link";
import { LinkIcon, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RedefinirForm } from "@/modules/auth/components/senha-forms";
import { tokenValido } from "@/modules/auth/queries";

export const metadata: Metadata = { title: "Nova senha" };

export default async function RedefinirSenha({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const valido = await tokenValido(token);

  if (!valido) {
    return (
      <div className="grid gap-5">
        <span className="flex size-11 items-center justify-center rounded-xl bg-warning-soft text-warning-soft-foreground">
          <LinkIcon className="size-5" />
        </span>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Link expirado ou já usado</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Por segurança, cada link de redefinição vale por 60 minutos e só pode ser usado uma vez.
          </p>
        </div>
        <Button asChild tamanho="lg">
          <Link href="/recuperar-senha">Pedir um novo link</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="grid gap-6">
      <div>
        <span className="mb-4 flex size-11 items-center justify-center rounded-xl bg-primary-soft text-primary">
          <ShieldCheck className="size-5" />
        </span>
        <h1 className="text-2xl font-semibold tracking-tight">Crie uma nova senha</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">Depois de salvar, você já entra direto no sistema.</p>
      </div>
      <RedefinirForm token={token} />
    </div>
  );
}
