import { sair } from "@/app/actions/auth";

export default function AssinaturaPendente() {
  return (
    <main className="mx-auto max-w-md px-4 py-16 text-center">
      <h1 className="text-2xl font-bold">Seu acesso está suspenso</h1>
      <p className="mt-3 text-stone-600">
        O período de teste terminou ou há uma mensalidade em aberto. Regularize o pagamento para
        voltar a usar o sistema. Seus dados continuam guardados.
      </p>
      <form action={sair} className="mt-6">
        <button className="botao-sec">Sair</button>
      </form>
    </main>
  );
}
