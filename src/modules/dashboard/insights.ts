import type { Tom } from "@/components/ui/estilos";
import { percentual, reais } from "@/lib/formato";
import { pctCmv } from "@/modules/cardapio/lucro";
import { fraseCobertura, qtd } from "@/modules/estoque/regras";

export type Insight = {
  id: string;
  tom: Extract<Tom, "danger" | "warning" | "success" | "info">;
  icone: "financeiro" | "estoque" | "tendencia" | "queda" | "pedido" | "caixa" | "assinatura" | "cardapio";
  titulo: string;
  descricao: string;
  acao?: { rotulo: string; href: string };
};

type InsumoAlerta = {
  id: string;
  nome: string;
  unidade: string;
  quantidade: number;
  nivel: "esgotado" | "critico" | "atencao" | "ok";
  cobertura: number | null;
};

type Entrada = {
  contasVencidas: { quantidade: number; total: number };
  contasHoje: { quantidade: number; total: number };
  receberHoje: { quantidade: number; total: number };
  insumos: InsumoAlerta[];
  emAlta: { nome: string; variacao: number; unidades: number; insumos: string[] }[];
  pedidosAtrasados: { quantidade: number; maisAntigo: number | null };
  pedidosAbertos: number;
  caixaAbertoHa: number | null; // horas
  ticketSemana: number | null; // variação
  faturamentoMes: number | null; // variação
  produtosSemFicha: number;
  temInsumos: boolean;
  diasTrial: number | null;
  /** Lucro por prato no plano: pratos com CMV acima da meta (do pior para o melhor). */
  margem: { meta: number; acima: { nome: string; cmv: number; sugerido: number | null }[]; sugestao: boolean } | null;
};

const ORDEM: Record<Insight["tom"], number> = { danger: 0, warning: 1, success: 2, info: 3 };
const plural = (n: number, um: string, varios: string) => (n === 1 ? um : varios);

/** Regras que transformam números em recomendações acionáveis. */
export function gerarInsights(e: Entrada): Insight[] {
  const lista: Insight[] = [];
  // Mesmo critério do menu lateral e da tela de estoque: quantidade ≤ mínimo.
  const criticos = e.insumos.filter((i) => i.nivel === "esgotado" || i.nivel === "critico");

  if (e.contasVencidas.quantidade) {
    lista.push({
      id: "contas-vencidas",
      tom: "danger",
      icone: "financeiro",
      titulo: `${e.contasVencidas.quantidade} ${plural(e.contasVencidas.quantidade, "conta vencida", "contas vencidas")}`,
      descricao: `${reais(e.contasVencidas.total)} em atraso. Regularize para evitar juros e multa.`,
      acao: { rotulo: "Ver contas", href: "/app/financeiro?filtro=vencidos" },
    });
  }

  // Giro alto + estoque baixo: o alerta mais valioso para restaurante.
  const usados = new Set<string>();
  for (const p of e.emAlta) {
    const falta = criticos.find((i) => p.insumos.includes(i.id));
    if (!falta) continue;
    usados.add(falta.id);
    lista.push({
      id: `giro-${p.nome}`,
      tom: "danger",
      icone: "estoque",
      titulo: `${p.nome}: giro alto e estoque baixo`,
      descricao: `Vendas +${percentual(p.variacao)} na semana e ${falta.nome.toLowerCase()} com ${falta.nivel === "esgotado" ? "estoque esgotado" : fraseCobertura(falta.cobertura)}. Reponha antes do próximo pico.`,
      acao: { rotulo: "Repor estoque", href: "/app/estoque" },
    });
    break;
  }

  const restantes = criticos.filter((i) => !usados.has(i.id));
  if (restantes.length === 1) {
    const i = restantes[0];
    lista.push({
      id: `estoque-${i.id}`,
      tom: i.nivel === "esgotado" ? "danger" : "warning",
      icone: "estoque",
      titulo: i.nivel === "esgotado" ? `${i.nome}: estoque esgotado` : `${i.nome}: ${fraseCobertura(i.cobertura)}`,
      descricao:
        i.nivel === "esgotado"
          ? "Produtos que usam este insumo podem faltar. Registre a entrada assim que chegar."
          : i.cobertura === null
            ? `Restam ${qtd(i.quantidade, i.unidade)}. Registre a entrada assim que a compra chegar.`
            : `Restam ${qtd(i.quantidade, i.unidade)} no ritmo atual de vendas.`,
      acao: { rotulo: "Registrar entrada", href: "/app/estoque" },
    });
  } else if (restantes.length > 1) {
    lista.push({
      id: "estoque-varios",
      tom: restantes.some((i) => i.nivel === "esgotado") ? "danger" : "warning",
      icone: "estoque",
      titulo: `${usados.size ? "Outros " : ""}${restantes.length} insumos abaixo do mínimo`,
      descricao: `${restantes
        .slice(0, 3)
        .map((i) => i.nome)
        .join(", ")}${restantes.length > 3 ? " e outros" : ""}. Registre a entrada assim que a compra chegar.`,
      acao: { rotulo: "Ver estoque", href: "/app/estoque" },
    });
  }

  if (e.contasHoje.quantidade) {
    lista.push({
      id: "contas-hoje",
      tom: "warning",
      icone: "financeiro",
      titulo: `${e.contasHoje.quantidade} ${plural(e.contasHoje.quantidade, "fatura vence", "faturas vencem")} hoje`,
      descricao: `${reais(e.contasHoje.total)} a pagar até o fim do dia.`,
      acao: { rotulo: "Pagar agora", href: "/app/financeiro?filtro=hoje" },
    });
  }

  if (e.pedidosAtrasados.quantidade) {
    lista.push({
      id: "pedidos-atrasados",
      tom: "warning",
      icone: "pedido",
      titulo: `${e.pedidosAtrasados.quantidade} ${plural(e.pedidosAtrasados.quantidade, "pedido aguardando", "pedidos aguardando")} há mais de 30 min`,
      descricao: `O mais antigo está há ${e.pedidosAtrasados.maisAntigo} min sem sair. Verifique a cozinha.`,
      acao: { rotulo: "Ver pedidos", href: "/app/pedidos" },
    });
  }

  if (e.margem && e.margem.acima.length) {
    const { meta, acima, sugestao } = e.margem;
    const pior = acima[0];
    lista.push({
      id: "margem-baixa",
      tom: "warning",
      icone: "cardapio",
      titulo:
        acima.length === 1
          ? `${pior.nome}: CMV de ${pctCmv(pior.cmv)}`
          : `${acima.length} pratos com CMV acima da meta`,
      descricao:
        sugestao && pior.sugerido
          ? `Meta de ${meta}%. ${acima.length === 1 ? "Preço sugerido" : `${pior.nome} está com ${pctCmv(pior.cmv)}; preço sugerido`}: ${reais(pior.sugerido)}. Aplique com um clique.`
          : `Meta de ${meta}%. ${acima.length === 1 ? "Revise" : `O pior é ${pior.nome}, com ${pctCmv(pior.cmv)}. Revise`} o preço ou a ficha técnica.`,
      acao: { rotulo: sugestao ? "Ver preços sugeridos" : "Revisar margens", href: "/app/cardapio?filtro=margem-baixa" },
    });
  }

  if (e.ticketSemana !== null && e.ticketSemana <= -0.1) {
    lista.push({
      id: "ticket-queda",
      tom: "warning",
      icone: "queda",
      titulo: `Ticket médio caiu ${percentual(Math.abs(e.ticketSemana))} na semana`,
      descricao: "Sugira entradas, bebidas e sobremesas para elevar o valor por pedido.",
      acao: { rotulo: "Ver cardápio", href: "/app/cardapio" },
    });
  }

  if (e.caixaAbertoHa !== null && e.caixaAbertoHa >= 16) {
    lista.push({
      id: "caixa-aberto",
      tom: "warning",
      icone: "caixa",
      titulo: "Caixa aberto há mais de 16 horas",
      descricao: "Feche o caixa do dia para conferir a gaveta e evitar diferenças.",
      acao: { rotulo: "Fechar caixa", href: "/app/caixa" },
    });
  } else if (e.caixaAbertoHa === null && e.pedidosAbertos > 0) {
    lista.push({
      id: "caixa-fechado",
      tom: "info",
      icone: "caixa",
      titulo: "Caixa fechado com pedidos em andamento",
      descricao: "Abra o caixa para conseguir receber os pagamentos.",
      acao: { rotulo: "Abrir caixa", href: "/app/caixa" },
    });
  }

  if (e.diasTrial !== null && e.diasTrial <= 3) {
    lista.push({
      id: "trial",
      tom: "warning",
      icone: "assinatura",
      titulo: e.diasTrial <= 0 ? "Seu teste termina hoje" : `Seu teste termina em ${e.diasTrial} ${plural(e.diasTrial, "dia", "dias")}`,
      descricao: "Escolha um plano para continuar usando sem interrupção. Seus dados ficam guardados.",
      acao: { rotulo: "Ver planos", href: "/app/configuracoes?aba=assinatura" },
    });
  }

  const alta = e.emAlta.find((p) => !lista.some((i) => i.id === `giro-${p.nome}`));
  if (alta) {
    lista.push({
      id: `alta-${alta.nome}`,
      tom: "success",
      icone: "tendencia",
      titulo: `${alta.nome} em alta: +${percentual(alta.variacao)}`,
      descricao: `${alta.unidades} unidades vendidas nos últimos 7 dias. Bom candidato a destaque no cardápio.`,
      acao: { rotulo: "Ver cardápio", href: "/app/cardapio" },
    });
  }

  if (e.faturamentoMes !== null && e.faturamentoMes >= 0.1) {
    lista.push({
      id: "mes-alta",
      tom: "success",
      icone: "tendencia",
      titulo: `Mês ${percentual(e.faturamentoMes)} acima do anterior`,
      descricao: "Comparando o mesmo período do mês passado.",
    });
  }

  if (e.receberHoje.quantidade) {
    lista.push({
      id: "receber-hoje",
      tom: "info",
      icone: "financeiro",
      titulo: `${reais(e.receberHoje.total)} a receber hoje`,
      descricao: `${e.receberHoje.quantidade} ${plural(e.receberHoje.quantidade, "recebimento previsto", "recebimentos previstos")}. Confirme a entrada no banco.`,
      acao: { rotulo: "Conferir", href: "/app/financeiro?tipo=RECEBER&filtro=hoje" },
    });
  }

  if (e.temInsumos && e.produtosSemFicha > 0) {
    lista.push({
      id: "sem-ficha",
      tom: "info",
      icone: "cardapio",
      titulo: `${e.produtosSemFicha} ${plural(e.produtosSemFicha, "produto sem", "produtos sem")} ficha técnica`,
      descricao: "Com a ficha, cada venda baixa o estoque automaticamente.",
      acao: { rotulo: "Completar fichas", href: "/app/cardapio?filtro=sem-ficha" },
    });
  }

  return lista.sort((a, b) => ORDEM[a.tom] - ORDEM[b.tom]);
}
