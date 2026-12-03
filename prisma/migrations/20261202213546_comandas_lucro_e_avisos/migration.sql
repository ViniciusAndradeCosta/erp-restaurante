-- AlterTable
ALTER TABLE "Insumo" ADD COLUMN     "custo" DECIMAL(12,4);

-- AlterTable
ALTER TABLE "Mesa" ADD COLUMN     "area" TEXT,
ADD COLUMN     "ativa" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "lugares" INTEGER NOT NULL DEFAULT 4;

-- AlterTable
ALTER TABLE "Pedido" ADD COLUMN     "contaPedidaEm" TIMESTAMP(3),
ADD COLUMN     "pessoas" INTEGER,
ADD COLUMN     "taxaServico" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Restaurante" ADD COLUMN     "metaCmv" INTEGER NOT NULL DEFAULT 35,
ADD COLUMN     "taxaServico" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "ConfigNotificacao" (
    "restauranteId" TEXT NOT NULL,
    "resumoDiario" BOOLEAN NOT NULL DEFAULT true,
    "horaResumo" INTEGER NOT NULL DEFAULT 23,
    "alertas" BOOLEAN NOT NULL DEFAULT true,
    "porEmail" BOOLEAN NOT NULL DEFAULT true,
    "noCelular" BOOLEAN NOT NULL DEFAULT true,
    "porWhatsapp" BOOLEAN NOT NULL DEFAULT false,
    "emails" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "whatsapps" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ConfigNotificacao_pkey" PRIMARY KEY ("restauranteId")
);

-- CreateTable
CREATE TABLE "InscricaoPush" (
    "id" TEXT NOT NULL,
    "restauranteId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "aparelho" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InscricaoPush_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NotificacaoEnviada" (
    "id" TEXT NOT NULL,
    "restauranteId" TEXT NOT NULL,
    "chave" TEXT NOT NULL,
    "canal" TEXT NOT NULL,
    "ok" BOOLEAN NOT NULL DEFAULT true,
    "detalhe" TEXT,
    "enviadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NotificacaoEnviada_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "InscricaoPush_endpoint_key" ON "InscricaoPush"("endpoint");

-- CreateIndex
CREATE INDEX "InscricaoPush_restauranteId_idx" ON "InscricaoPush"("restauranteId");

-- CreateIndex
CREATE INDEX "NotificacaoEnviada_restauranteId_enviadoEm_idx" ON "NotificacaoEnviada"("restauranteId", "enviadoEm");

-- CreateIndex
CREATE UNIQUE INDEX "NotificacaoEnviada_restauranteId_chave_canal_key" ON "NotificacaoEnviada"("restauranteId", "chave", "canal");

-- AddForeignKey
ALTER TABLE "ConfigNotificacao" ADD CONSTRAINT "ConfigNotificacao_restauranteId_fkey" FOREIGN KEY ("restauranteId") REFERENCES "Restaurante"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InscricaoPush" ADD CONSTRAINT "InscricaoPush_restauranteId_fkey" FOREIGN KEY ("restauranteId") REFERENCES "Restaurante"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InscricaoPush" ADD CONSTRAINT "InscricaoPush_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotificacaoEnviada" ADD CONSTRAINT "NotificacaoEnviada_restauranteId_fkey" FOREIGN KEY ("restauranteId") REFERENCES "Restaurante"("id") ON DELETE CASCADE ON UPDATE CASCADE;
