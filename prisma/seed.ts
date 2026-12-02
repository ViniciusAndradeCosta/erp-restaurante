import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();

async function main() {
  const planos = [
    { id: "plano-essencial", nome: "Essencial", precoCentavos: 9900, limiteUsuarios: 3 },
    { id: "plano-profissional", nome: "Profissional", precoCentavos: 19900, limiteUsuarios: 10 },
    { id: "plano-rede", nome: "Rede", precoCentavos: 39900, limiteUsuarios: 50 },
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
