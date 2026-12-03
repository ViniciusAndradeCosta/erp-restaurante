import type { Papel } from "@prisma/client";
import {
  Armchair,
  BookOpenText,
  ClipboardList,
  Landmark,
  LayoutDashboard,
  Package,
  Settings,
  UsersRound,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { ATENDIMENTO, GESTAO, OPERA_CAIXA } from "@/lib/papeis";
import type { RecursoBloqueavel } from "@/modules/planos/recursos";

export type Contadores = {
  pedidosAbertos: number;
  mesasOcupadas: number;
  estoqueCritico: number;
  contasVencidas: number;
  caixaAberto: boolean;
};

export type ItemNav = {
  href: string;
  rotulo: string;
  descricao: string;
  icone: LucideIcon;
  papeis?: Papel[];
  /** Fora do plano, o item continua no menu com cadeado e a tela mostra o convite de upgrade. */
  recurso?: RecursoBloqueavel;
  contador?: (c: Contadores) => { valor: number; tom: "neutral" | "danger" | "warning" } | null;
};

export const NAV: { grupo: string; itens: ItemNav[] }[] = [
  {
    grupo: "Operação",
    itens: [
      { href: "/app", rotulo: "Painel", descricao: "Visão executiva do dia e do mês", icone: LayoutDashboard },
      {
        href: "/app/pedidos",
        rotulo: "Pedidos",
        descricao: "Comandas de mesa, balcão e delivery",
        icone: ClipboardList,
        contador: (c) => (c.pedidosAbertos ? { valor: c.pedidosAbertos, tom: "neutral" } : null),
      },
      {
        href: "/app/mesas",
        rotulo: "Mesas",
        descricao: "Mapa do salão com a comanda de cada mesa",
        icone: Armchair,
        contador: (c) => (c.mesasOcupadas ? { valor: c.mesasOcupadas, tom: "neutral" } : null),
      },
      { href: "/app/caixa", rotulo: "Caixa", descricao: "Abertura, sangria, suprimento e fechamento", icone: Wallet, papeis: OPERA_CAIXA },
    ],
  },
  {
    grupo: "Gestão",
    itens: [
      { href: "/app/cardapio", rotulo: "Cardápio", descricao: "Produtos, categorias e ficha técnica", icone: BookOpenText },
      {
        href: "/app/estoque",
        rotulo: "Estoque",
        descricao: "Insumos, entradas e alertas de mínimo",
        icone: Package,
        papeis: GESTAO,
        contador: (c) => (c.estoqueCritico ? { valor: c.estoqueCritico, tom: "warning" } : null),
      },
      { href: "/app/clientes", rotulo: "Clientes", descricao: "Cadastro e histórico de consumo", icone: UsersRound, papeis: ATENDIMENTO },
      {
        href: "/app/financeiro",
        rotulo: "Financeiro",
        descricao: "Contas a pagar, a receber e fluxo de caixa",
        icone: Landmark,
        papeis: GESTAO,
        recurso: "financeiro",
        contador: (c) => (c.contasVencidas ? { valor: c.contasVencidas, tom: "danger" } : null),
      },
    ],
  },
  {
    grupo: "Sistema",
    itens: [
      { href: "/app/configuracoes", rotulo: "Configurações", descricao: "Empresa, equipe, assinatura e aparência", icone: Settings, papeis: GESTAO },
    ],
  },
];

export function navPermitida(papel: Papel) {
  return NAV.map((g) => ({ ...g, itens: g.itens.filter((i) => !i.papeis || i.papeis.includes(papel)) })).filter(
    (g) => g.itens.length > 0,
  );
}

/** O item depende de um recurso que o plano não libera. */
export const itemBloqueado = (item: ItemNav, recursos: readonly string[]) => Boolean(item.recurso && !recursos.includes(item.recurso));

export function itemAtivo(href: string, pathname: string) {
  return href === "/app" ? pathname === "/app" : pathname === href || pathname.startsWith(`${href}/`);
}
