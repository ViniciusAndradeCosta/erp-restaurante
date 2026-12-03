export type PassoChecklist = {
  id: string;
  titulo: string;
  descricao: string;
  feito: boolean;
  href?: string;
  cta?: string;
};

/** Primeiros passos derivados dos próprios dados (nada para o usuário "marcar"). */
export function montarChecklist(c: {
  temDadosEmpresa: boolean;
  produtos: number;
  /** O plano inclui a ficha técnica; sem ela, o passo vira "cadastre os insumos". */
  fichaTecnica: boolean;
  fichas: number;
  insumos: number;
  caixas: number;
  vendas: number;
  usuarios: number;
}): PassoChecklist[] {
  return [
    { id: "conta", titulo: "Crie sua conta", descricao: "Pronto! Seu restaurante já está no ar.", feito: true },
    {
      id: "empresa",
      titulo: "Complete os dados do restaurante",
      descricao: "CNPJ e telefone identificam sua empresa nos comprovantes.",
      feito: c.temDadosEmpresa,
      href: "/app/configuracoes",
      cta: "Completar dados",
    },
    {
      id: "cardapio",
      titulo: "Cadastre seu cardápio",
      descricao: "Produtos, preços e categorias em poucos minutos.",
      feito: c.produtos > 0,
      href: "/app/cardapio",
      cta: "Adicionar produtos",
    },
    c.fichaTecnica
      ? {
          id: "ficha",
          titulo: "Monte uma ficha técnica",
          descricao: "Cada venda passa a baixar o estoque automaticamente.",
          feito: c.fichas > 0,
          href: "/app/estoque",
          cta: "Cadastrar insumos",
        }
      : {
          id: "insumos",
          titulo: "Cadastre seus insumos",
          descricao: "Defina o estoque mínimo e receba alertas antes de faltar.",
          feito: c.insumos > 0,
          href: "/app/estoque",
          cta: "Cadastrar insumos",
        },
    {
      id: "caixa",
      titulo: "Abra o caixa",
      descricao: "Troco inicial, sangrias e fechamento conferido.",
      feito: c.caixas > 0,
      href: "/app/caixa",
      cta: "Abrir caixa",
    },
    {
      id: "venda",
      titulo: "Registre a primeira venda",
      descricao: "Abra um pedido, adicione itens e receba.",
      feito: c.vendas > 0,
      href: "/app/pedidos",
      cta: "Novo pedido",
    },
    {
      id: "equipe",
      titulo: "Convide sua equipe",
      descricao: "Garçons, caixa e cozinha com acesso próprio.",
      feito: c.usuarios > 1,
      href: "/app/configuracoes?aba=equipe",
      cta: "Convidar equipe",
    },
  ];
}
