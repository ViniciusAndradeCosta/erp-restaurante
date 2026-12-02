import Link from "next/link";
import { cadastrar } from "@/app/actions/auth";
import { FormAuth } from "@/components/FormAuth";

export default function Cadastro() {
  return (
    <main className="mx-auto max-w-sm px-4 py-16">
      <h1 className="mb-1 text-2xl font-bold">Criar conta</h1>
      <p className="mb-6 text-sm text-stone-600">14 dias grátis. Sem cartão de crédito.</p>
      <div className="cartao">
        <FormAuth
          acao={cadastrar}
          botao="Criar meu restaurante"
          campos={[
            { nome: "restaurante", rotulo: "Nome do restaurante" },
            { nome: "nome", rotulo: "Seu nome" },
            { nome: "email", rotulo: "E-mail", tipo: "email" },
            { nome: "senha", rotulo: "Senha (mín. 8 caracteres)", tipo: "password" },
          ]}
        />
      </div>
      <p className="mt-4 text-center text-sm text-stone-600">
        Já tem conta? <Link href="/entrar" className="text-orange-600 underline">Entrar</Link>
      </p>
    </main>
  );
}
