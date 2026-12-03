-- AlterTable
ALTER TABLE "Plano" ADD COLUMN     "descricao" TEXT,
ADD COLUMN     "destaque" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "recursos" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- Nova divisão dos planos em bancos que já tinham os planos do seed.
-- Em banco novo não há planos ainda: o seed cria os três com os mesmos dados.
UPDATE "Plano"
SET "descricao" = 'Para organizar a operação do dia a dia.',
    "recursos" = ARRAY['operacao', 'estoque', 'alertas_painel', 'suporte_email']
WHERE "id" = 'plano-essencial';

UPDATE "Plano"
SET "descricao" = 'Para controlar custos e saber onde está o lucro.',
    "destaque" = true,
    "recursos" = ARRAY['operacao', 'estoque', 'alertas_painel', 'suporte_email',
                       'ficha_tecnica', 'financeiro', 'lucro_prato', 'alertas_celular', 'suporte_chat']
WHERE "id" = 'plano-profissional';

-- O plano Rede vira Premium, com novo id: as assinaturas do Rede passam para o Premium
-- e o Rede sai da tabela (um plano para várias lojas pode voltar depois, sob consulta).
INSERT INTO "Plano" ("id", "nome", "descricao", "precoCentavos", "limiteUsuarios", "recursos")
SELECT 'plano-premium', 'Premium', 'Para acompanhar o restaurante de longe, com atendimento dedicado.', 39900, 30,
       ARRAY['operacao', 'estoque', 'alertas_painel', 'suporte_email',
             'ficha_tecnica', 'financeiro', 'lucro_prato', 'alertas_celular', 'suporte_chat',
             'sugestao_preco', 'whatsapp', 'suporte_prioritario', 'implantacao']
WHERE EXISTS (SELECT 1 FROM "Plano" WHERE "id" = 'plano-rede')
ON CONFLICT ("id") DO NOTHING;

UPDATE "Assinatura" SET "planoId" = 'plano-premium'
WHERE "planoId" = 'plano-rede' AND EXISTS (SELECT 1 FROM "Plano" WHERE "id" = 'plano-premium');

DELETE FROM "Plano"
WHERE "id" = 'plano-rede' AND NOT EXISTS (SELECT 1 FROM "Assinatura" WHERE "planoId" = 'plano-rede');
