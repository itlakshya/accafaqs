-- CreateTable
CREATE TABLE "Category" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Category_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Category_name_key" ON "Category"("name");

-- Seed the categories that were previously hardcoded
INSERT INTO "Category" ("name") VALUES
    ('Registration Process and Steps'),
    ('Payment and Fee-Related Queries'),
    ('Document Requirements & Format');
