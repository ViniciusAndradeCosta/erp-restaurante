"use client";

import { useState } from "react";
import { Mail, MapPin, Phone, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Campo } from "@/components/ui/campo";
import { Dialog, SheetBody, SheetContent, SheetFooter, SheetHeader } from "@/components/ui/dialog";
import { Input, Textarea } from "@/components/ui/input";
import { useAcao } from "@/hooks/use-acao";
import { formatarDocumento, formatarTelefone } from "@/lib/formato";
import { salvarCliente } from "../actions";

export type ClienteEdicao = {
  id: string;
  nome: string;
  telefone: string | null;
  email: string | null;
  documento: string | null;
  endereco: string | null;
  observacao: string | null;
};

export function ClienteSheet({
  aberto,
  aoMudar,
  cliente,
}: {
  aberto: boolean;
  aoMudar: (v: boolean) => void;
  cliente?: ClienteEdicao | null;
}) {
  return (
    <Dialog open={aberto} onOpenChange={aoMudar}>
      <SheetContent>
        <FormCliente key={cliente?.id ?? "novo"} cliente={cliente ?? null} fechar={() => aoMudar(false)} />
      </SheetContent>
    </Dialog>
  );
}

function FormCliente({ cliente, fechar }: { cliente: ClienteEdicao | null; fechar: () => void }) {
  const [telefone, setTelefone] = useState(cliente?.telefone ?? "");
  const [documento, setDocumento] = useState(cliente?.documento ?? "");
  const { onSubmit, pendente, erros, limparErro } = useAcao(salvarCliente, { aoSucesso: fechar });

  return (
    <form onSubmit={onSubmit} className="flex h-full flex-col" noValidate>
      <SheetHeader icone={<UserRound />} titulo={cliente ? "Editar cliente" : "Novo cliente"} descricao="Dados para delivery, convênios e fidelização" />
      <SheetBody className="grid content-start gap-4">
        {cliente && <input type="hidden" name="id" value={cliente.id} />}
        <Campo rotulo="Nome" htmlFor="nome-cliente" erro={erros.nome}>
          <Input
            id="nome-cliente"
            name="nome"
            defaultValue={cliente?.nome}
            placeholder="Nome completo ou razão social"
            invalido={Boolean(erros.nome)}
            onChange={() => limparErro("nome")}
            autoFocus
          />
        </Campo>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo="Telefone / WhatsApp" htmlFor="telefone" erro={erros.telefone} opcional>
            <Input
              id="telefone"
              name="telefone"
              inputMode="tel"
              icone={<Phone />}
              placeholder="(11) 90000-0000"
              value={telefone}
              onChange={(e) => {
                setTelefone(formatarTelefone(e.target.value));
                limparErro("telefone");
              }}
              invalido={Boolean(erros.telefone)}
              className="tabular-nums"
            />
          </Campo>
          <Campo rotulo="CPF ou CNPJ" htmlFor="documento" erro={erros.documento} opcional>
            <Input
              id="documento"
              name="documento"
              inputMode="numeric"
              placeholder="000.000.000-00"
              value={documento}
              onChange={(e) => {
                setDocumento(formatarDocumento(e.target.value));
                limparErro("documento");
              }}
              invalido={Boolean(erros.documento)}
              className="tabular-nums"
            />
          </Campo>
        </div>
        <Campo rotulo="E-mail" htmlFor="email-cliente" erro={erros.email} opcional>
          <Input
            id="email-cliente"
            name="email"
            type="email"
            icone={<Mail />}
            defaultValue={cliente?.email ?? ""}
            placeholder="cliente@email.com"
            invalido={Boolean(erros.email)}
            onChange={() => limparErro("email")}
          />
        </Campo>
        <Campo rotulo="Endereço de entrega" htmlFor="endereco" opcional>
          <Input id="endereco" name="endereco" icone={<MapPin />} defaultValue={cliente?.endereco ?? ""} placeholder="Rua, número, bairro" />
        </Campo>
        <Campo rotulo="Observações" htmlFor="obs-cliente" opcional>
          <Textarea id="obs-cliente" name="observacao" rows={3} defaultValue={cliente?.observacao ?? ""} placeholder="Preferências, alergias, condições de convênio…" />
        </Campo>
      </SheetBody>
      <SheetFooter>
        <Button type="button" variante="secondary" onClick={fechar}>
          Cancelar
        </Button>
        <Button type="submit" carregando={pendente}>
          {cliente ? "Salvar alterações" : "Cadastrar cliente"}
        </Button>
      </SheetFooter>
    </form>
  );
}
