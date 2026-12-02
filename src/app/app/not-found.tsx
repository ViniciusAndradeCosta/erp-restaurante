import Link from "next/link";
import { SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";

export default function NaoEncontrado() {
  return (
    <Card className="mx-auto mt-10 max-w-lg">
      <EmptyState
        icone={<SearchX />}
        titulo="Registro não encontrado"
        descricao="Ele pode ter sido removido ou pertence a outro restaurante."
      >
        <Button asChild variante="secondary">
          <Link href="/app">Voltar ao painel</Link>
        </Button>
      </EmptyState>
    </Card>
  );
}
