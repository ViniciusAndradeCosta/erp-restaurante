/**
 * Catálogo dos recursos vendidos nos planos (compartilhado entre servidor e cliente).
 *
 * Cada plano guarda no banco (Plano.recursos) os códigos que libera. Aqui fica o que
 * o código sabe de cada recurso: como ele aparece no site e se já existe ("em breve").
 * Só os recursos de BLOQUEAVEIS são travados pelo sistema; os demais descrevem o plano.
 */

type DefRecurso = {
  /** Como aparece na lista do plano. */
  rotulo: string;
  /** Ainda em desenvolvimento: aparece com o selo "em breve". */
  emBreve?: boolean;
  /** Nome e benefício mostrados no convite de upgrade (recursos bloqueáveis). */
  nome?: string;
  beneficio?: string;
};

const CATALOGO = {
  operacao: { rotulo: "Pedidos, caixa, cardápio e clientes" },
  estoque: { rotulo: "Estoque com alerta de mínimo" },
  alertas_painel: { rotulo: "Alertas no painel" },
  ficha_tecnica: {
    rotulo: "Ficha técnica com baixa automática no estoque",
    nome: "Ficha técnica",
    beneficio:
      "Diga quanto de cada insumo vai em cada prato: a cada venda paga o estoque baixa sozinho e o sistema avisa quantos dias ainda restam.",
  },
  financeiro: {
    rotulo: "Financeiro: contas a pagar e a receber e fluxo de caixa",
    nome: "Financeiro",
    beneficio: "Lance as contas a pagar e a receber, dê baixa em um clique e veja o saldo previsto para os próximos 30 dias.",
  },
  lucro_prato: { rotulo: "Lucro por prato (CMV e margem)", emBreve: true },
  alertas_celular: { rotulo: "Alertas no celular e resumo diário por e-mail", emBreve: true },
  sugestao_preco: { rotulo: "Alerta de margem com sugestão de preço", emBreve: true },
  whatsapp: { rotulo: "Resumo diário e alertas no WhatsApp", emBreve: true },
  suporte_email: { rotulo: "Suporte por e-mail" },
  suporte_chat: { rotulo: "Suporte por chat" },
  suporte_prioritario: { rotulo: "Suporte prioritário" },
  implantacao: { rotulo: "Implantação feita pela nossa equipe" },
} satisfies Record<string, DefRecurso>;

export type Recurso = keyof typeof CATALOGO;
export const RECURSOS: Record<Recurso, DefRecurso> = CATALOGO;
const ORDEM = Object.keys(CATALOGO) as Recurso[];

/** Recursos que o sistema trava (com convite de upgrade) quando o plano não os inclui. */
export const BLOQUEAVEIS = ["ficha_tecnica", "financeiro"] as const satisfies readonly Recurso[];
export type RecursoBloqueavel = (typeof BLOQUEAVEIS)[number];

/** Plano do teste grátis e da demonstração: tudo liberado, e o dono escolhe o plano no fim. */
export const PLANO_DO_TESTE = "plano-premium";

/** Plano como aparece no site e na aba Assinatura. */
export type PlanoVitrine = {
  id: string;
  nome: string;
  descricao: string | null;
  preco: number;
  limiteUsuarios: number;
  recursos: string[];
  destaque: boolean;
};

export const temRecurso = (recursos: readonly string[], recurso: Recurso) => recursos.includes(recurso);

/** O plano mais barato que libera o recurso (para o convite de upgrade). */
export function planoMinimo<P extends { preco: number; recursos: readonly string[] }>(planos: readonly P[], recurso: Recurso) {
  return [...planos].sort((a, b) => a.preco - b.preco).find((p) => p.recursos.includes(recurso)) ?? null;
}

/** Itens do plano na ordem do catálogo, sem os que já estão no plano `base`. */
export function itensDoPlano(recursos: readonly string[], base: readonly string[] = []) {
  return ORDEM.filter((r) => recursos.includes(r) && !base.includes(r)).map((codigo) => ({ codigo, ...RECURSOS[codigo] }));
}
