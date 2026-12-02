import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import type { Recurso } from "../src/modules/planos/recursos";

const db = new PrismaClient();

// Cada plano inclui tudo do anterior: o site mostra "Tudo do Essencial, mais:".
// Antes de mudar, lembre que bancos já populados recebem os planos pela migração recursos_dos_planos.
const ESSENCIAL: Recurso[] = ["operacao", "estoque", "alertas_painel", "suporte_email"];
const PROFISSIONAL: Recurso[] = [...ESSENCIAL, "ficha_tecnica", "financeiro", "lucro_prato", "alertas_celular", "suporte_chat"];
const PREMIUM: Recurso[] = [...PROFISSIONAL, "sugestao_preco", "whatsapp", "suporte_prioritario", "implantacao"];

async function main() {
  const planos = [
    {
      id: "plano-essencial",
      nome: "Essencial",
      descricao: "Para organizar a operação do dia a dia.",
      precoCentavos: 9900,
      limiteUsuarios: 3,
      recursos: ESSENCIAL,
      destaque: false,
    },
    {
      id: "plano-profissional",
      nome: "Profissional",
      descricao: "Para controlar custos e saber onde está o lucro.",
      precoCentavos: 19900,
      limiteUsuarios: 10,
      recursos: PROFISSIONAL,
      destaque: true,
    },
    {
      id: "plano-premium",
      nome: "Premium",
      descricao: "Para acompanhar o restaurante de longe, com atendimento dedicado.",
      precoCentavos: 39900,
      limiteUsuarios: 30,
      recursos: PREMIUM,
      destaque: false,
    },
  ];
  for (const p of planos) await db.plano.upsert({ where: { id: p.id }, update: p, create: p });

  const email = process.env.SUPERADMIN_EMAIL ?? "admin@erp.local";
  const senha = process.env.SUPERADMIN_SENHA ?? "admin12345";
  await db.usuario.upsert({
    where: { email },
    update: {},
    create: { nome: "Administração", email, senhaHash: await bcrypt.hash(senha, 10), papel: "SUPERADMIN" },
  });
  console.log(`Planos criados. Superadmin: ${email}`);
}

main().finally(() => db.$disconnect());
