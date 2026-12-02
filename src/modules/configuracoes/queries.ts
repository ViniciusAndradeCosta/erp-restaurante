import "server-only";
import { db } from "@/lib/db";

export async function dadosConfiguracoes(restauranteId: string) {
  const [restaurante, usuarios, planos] = await Promise.all([
    db.restaurante.findUnique({
      where: { id: restauranteId },
      select: {
        nome: true,
        cnpj: true,
        telefone: true,
        demo: true,
        criadoEm: true,
        assinatura: {
          select: { status: true, fimTrial: true, proximoVencimento: true, plano: { select: { id: true, nome: true, precoCentavos: true, limiteUsuarios: true } } },
        },
      },
    }),
    db.usuario.findMany({
      where: { restauranteId },
      select: { id: true, nome: true, email: true, papel: true, ativo: true, criadoEm: true },
      orderBy: [{ ativo: "desc" }, { criadoEm: "asc" }],
    }),
    db.plano.findMany({ where: { ativo: true }, orderBy: { precoCentavos: "asc" } }),
  ]);
  return {
    restaurante: restaurante && {
      ...restaurante,
      criadoEm: restaurante.criadoEm.toISOString(),
      assinatura: restaurante.assinatura && {
        ...restaurante.assinatura,
        fimTrial: restaurante.assinatura.fimTrial?.toISOString() ?? null,
        proximoVencimento: restaurante.assinatura.proximoVencimento?.toISOString() ?? null,
      },
    },
    usuarios: usuarios.map((u) => ({ ...u, criadoEm: u.criadoEm.toISOString() })),
    planos: planos.map((p) => ({ id: p.id, nome: p.nome, preco: p.precoCentavos, limiteUsuarios: p.limiteUsuarios })),
  };
}

export type DadosConfiguracoes = Awaited<ReturnType<typeof dadosConfiguracoes>>;
