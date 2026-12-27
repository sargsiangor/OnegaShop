-- AlterTable
ALTER TABLE "User"
ADD COLUMN "phone" TEXT,
ADD COLUMN "deliveryCity" TEXT,
ADD COLUMN "deliveryAddress" TEXT;

-- AlterTable
ALTER TABLE "Order"
ADD COLUMN "deliveryAddress" TEXT;
