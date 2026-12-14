-- CreateTable
CREATE TABLE "ShelfleDay" (
    "date" TEXT NOT NULL,
    "shelfNumber" INTEGER NOT NULL,
    "promptIds" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ShelfleDay_pkey" PRIMARY KEY ("date")
);
