import { z } from "zod";

/**
 * Cardápio digital e delivery (compartilhado entre servidor e cliente).
 */

/** "Cantina Sabor da Casa" → "cantina-sabor-da-casa" */
export function gerarSlug(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

export const SLUG_VALIDO = /^[a-z0-9](?:[a-z0-9-]{1,46}[a-z0-9])$/;

/** Formas aceitas na entrega (pagamento na hora, com a maquininha ou em dinheiro). */
export const FORMAS_ENTREGA = [
  ["PIX", "Pix na entrega"],
  ["CREDITO", "Cartão de crédito"],
  ["DEBITO", "Cartão de débito"],
  ["DINHEIRO", "Dinheiro"],
  ["VALE_REFEICAO", "Vale-refeição"],
] as const;
export type FormaEntrega = (typeof FORMAS_ENTREGA)[number][0];

export type ItemCarrinho = { produtoId: string; quantidade: number; observacao?: string };

export const MAX_ITENS = 40;

/** Pedido enviado pelo cardápio digital. Preços e taxa são recalculados no servidor. */
export const pedidoOnlineSchema = z
  .object({
    slug: z.string().min(1),
    /** Gerada no navegador a cada carrinho: evita pedido duplicado por clique duplo ou reenvio. */
    chave: z.string().uuid(),
    nome: z.string().trim().min(2, "Informe seu nome").max(60),
    telefone: z
      .string()
      .transform((v) => v.replace(/\D/g, ""))
      .refine((v) => v.length === 10 || v.length === 11, "Informe o WhatsApp com DDD"),
    bairroId: z.string().min(1, "Escolha o bairro"),
    endereco: z.string().trim().min(5, "Informe rua e número").max(160),
    complemento: z.string().trim().max(80).optional().default(""),
    forma: z.enum(["PIX", "CREDITO", "DEBITO", "DINHEIRO", "VALE_REFEICAO"], { errorMap: () => ({ message: "Escolha como vai pagar" }) }),
    trocoPara: z.number().int().positive().nullable().optional(),
    observacao: z.string().trim().max(200).optional().default(""),
    itens: z
      .array(
        z.object({
          produtoId: z.string().min(1),
          quantidade: z.number().int().min(1).max(50),
          observacao: z.string().trim().max(120).optional(),
        }),
      )
      .min(1, "Seu carrinho está vazio")
      .max(MAX_ITENS),
  });

export type PedidoOnline = z.input<typeof pedidoOnlineSchema>;

export type ConfirmacaoPedido = {
  id: string;
  numero: number;
  total: number;
  previsaoMin: number;
  forma: FormaEntrega;
  trocoPara: number | null;
};
