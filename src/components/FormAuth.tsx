"use client";

import { useActionState } from "react";
import type { Estado } from "@/app/actions/auth";

type Campo = { nome: string; rotulo: string; tipo?: string };

export function FormAuth({
  acao,
  campos,
  botao,
}: {
  acao: (e: Estado, f: FormData) => Promise<Estado>;
  campos: Campo[];
  botao: string;
}) {
  const [estado, enviar, pendente] = useActionState(acao, undefined);
  return (
    <form action={enviar} className="space-y-4">
      {campos.map((c) => (
        <label key={c.nome} className="block">
          <span className="mb-1 block text-sm font-medium text-stone-700">{c.rotulo}</span>
          <input name={c.nome} type={c.tipo ?? "text"} required className="campo" />
        </label>
      ))}
      {estado?.erro && <p className="text-sm text-red-600">{estado.erro}</p>}
      <button className="botao w-full" disabled={pendente}>
        {pendente ? "Aguarde..." : botao}
      </button>
    </form>
  );
}
