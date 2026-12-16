-- CreateEnum
CREATE TYPE "SelectionCorrectionAction" AS ENUM ('UPDATE', 'VOID');

-- DropIndex
DROP INDEX "StudentSelection_studentId_key";

-- AlterTable
ALTER TABLE "StudentSelection" ADD COLUMN     "isVoided" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "StudentSelection" ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1;

-- CreateTable
CREATE TABLE "StudentSelectionCorrectionHistory" (
    "id" SERIAL NOT NULL,
    "selectionId" INTEGER NOT NULL,
    "action" "SelectionCorrectionAction" NOT NULL,
    "reasonCode" TEXT NOT NULL,
    "reasonDetails" TEXT,
    "previousStatus" "SelectionStatus",
    "newStatus" "SelectionStatus",
    "previousPackageLPA" DOUBLE PRECISION,
    "newPackageLPA" DOUBLE PRECISION,
    "performedByUserId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StudentSelectionCorrectionHistory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "StudentSelectionCorrectionHistory_selectionId_createdAt_idx" ON "StudentSelectionCorrectionHistory"("selectionId", "createdAt");

-- AddForeignKey
ALTER TABLE "StudentSelectionCorrectionHistory" ADD CONSTRAINT "StudentSelectionCorrectionHistory_selectionId_fkey" FOREIGN KEY ("selectionId") REFERENCES "StudentSelection"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentSelectionCorrectionHistory" ADD CONSTRAINT "StudentSelectionCorrectionHistory_performedByUserId_fkey" FOREIGN KEY ("performedByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Create partial unique index: only one active selection per student
CREATE UNIQUE INDEX "StudentSelection_active_studentId_key"
ON "StudentSelection"("studentId")
WHERE "isVoided" = false;
