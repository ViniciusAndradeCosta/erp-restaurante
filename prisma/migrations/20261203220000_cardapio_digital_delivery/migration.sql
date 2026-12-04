-- CreateEnum
CREATE TYPE "OrigemPedido" AS ENUM ('SISTEMA', 'ONLINE');

-- AlterTable
ALTER TABLE "Pedido" ADD COLUMN     "atualizadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "bairro" TEXT,
ADD COLUMN     "endereco" TEXT,
ADD COLUMN     "formaPrevista" "FormaPagamento",
ADD COLUMN     "origem" "OrigemPedido" NOT NULL DEFAULT 'SISTEMA',
ADD COLUMN     "statusEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "taxaEntrega" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "telefone" TEXT,
ADD COLUMN     "trocoPara" INTEGER;

-- AlterTable
ALTER TABLE "Produto" ADD COLUMN     "esgotado" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Restaurante" ADD COLUMN     "deliveryAtivo" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "pedidoMinimo" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "slug" TEXT,
ADD COLUMN     "tempoPreparo" INTEGER NOT NULL DEFAULT 30;

-- CreateTable
CREATE TABLE "BairroEntrega" (
    "id" TEXT NOT NULL,
    "restauranteId" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "taxaCentavos" INTEGER NOT NULL,
    "tempoMin" INTEGER NOT NULL DEFAULT 30,
    "ativo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "BairroEntrega_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "BairroEntrega_restauranteId_nome_key" ON "BairroEntrega"("restauranteId", "nome");

-- CreateIndex
CREATE INDEX "Pedido_restauranteId_atualizadoEm_idx" ON "Pedido"("restauranteId", "atualizadoEm");

-- CreateIndex
CREATE UNIQUE INDEX "Restaurante_slug_key" ON "Restaurante"("slug");

-- AddForeignKey
ALTER TABLE "BairroEntrega" ADD CONSTRAINT "BairroEntrega_restauranteId_fkey" FOREIGN KEY ("restauranteId") REFERENCES "Restaurante"("id") ON DELETE CASCADE ON UPDATE CASCADE;
