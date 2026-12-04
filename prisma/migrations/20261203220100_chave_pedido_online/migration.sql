-- AlterTable
ALTER TABLE "Pedido" ADD COLUMN     "chaveOnline" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Pedido_chaveOnline_key" ON "Pedido"("chaveOnline");
