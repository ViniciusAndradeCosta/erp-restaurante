import Link from "next/link";
import { entrar } from "@/app/actions/auth";
import { FormAuth } from "@/components/FormAuth";

export default function Entrar() {
  return (
    <main className="mx-auto max-w-sm px-4 py-16">
      <h1 className="mb-6 text-2xl font-bold">Entrar</h1>
      <div className="cartao">
        <FormAuth
          acao={entrar}
          botao="Entrar"
          campos={[
            { nome: "email", rotulo: "E-mail", tipo: "email" },
            { nome: "senha", rotulo: "Senha", tipo: "password" },
          ]}
        />
      </div>
      <p className="mt-4 text-center text-sm text-stone-600">
        Ainda não tem conta? <Link href="/cadastro" className="text-orange-600 underline">Teste grátis</Link>
      </p>
    </main>
  );
}
