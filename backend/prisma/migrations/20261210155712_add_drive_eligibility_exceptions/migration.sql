-- CreateEnum
CREATE TYPE "DriveEligibilityExceptionReason" AS ENUM ('RECRUITER_APPROVAL', 'COLLEGE_APPROVED', 'RECRUITER_WITHDREW_APPROVAL', 'OTHER');

-- CreateEnum
CREATE TYPE "DriveEligibilityExceptionAction" AS ENUM ('APPROVED', 'REVOKED');

-- CreateTable
CREATE TABLE "DriveEligibilityException" (
    "id" SERIAL NOT NULL,
    "studentId" INTEGER NOT NULL,
    "driveId" INTEGER NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "reasonCode" "DriveEligibilityExceptionReason" NOT NULL,
    "reasonDetails" TEXT,
    "approvedByUserId" INTEGER NOT NULL,
    "approvedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedByUserId" INTEGER,
    "revokedAt" TIMESTAMP(3),

    CONSTRAINT "DriveEligibilityException_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DriveEligibilityExceptionHistory" (
    "id" SERIAL NOT NULL,
    "exceptionId" INTEGER NOT NULL,
    "studentId" INTEGER NOT NULL,
    "driveId" INTEGER NOT NULL,
    "action" "DriveEligibilityExceptionAction" NOT NULL,
    "reasonCode" "DriveEligibilityExceptionReason" NOT NULL,
    "reasonDetails" TEXT,
    "affectedRules" JSONB,
    "performedByUserId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DriveEligibilityExceptionHistory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DriveEligibilityException_studentId_driveId_key" ON "DriveEligibilityException"("studentId", "driveId");

-- CreateIndex
CREATE INDEX "DriveEligibilityExceptionHistory_exceptionId_createdAt_idx" ON "DriveEligibilityExceptionHistory"("exceptionId", "createdAt");

-- CreateIndex
CREATE INDEX "DriveEligibilityExceptionHistory_studentId_driveId_idx" ON "DriveEligibilityExceptionHistory"("studentId", "driveId");

-- AddForeignKey
ALTER TABLE "DriveEligibilityException" ADD CONSTRAINT "DriveEligibilityException_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DriveEligibilityException" ADD CONSTRAINT "DriveEligibilityException_driveId_fkey" FOREIGN KEY ("driveId") REFERENCES "PlacementDrive"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DriveEligibilityException" ADD CONSTRAINT "DriveEligibilityException_approvedByUserId_fkey" FOREIGN KEY ("approvedByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DriveEligibilityException" ADD CONSTRAINT "DriveEligibilityException_revokedByUserId_fkey" FOREIGN KEY ("revokedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DriveEligibilityExceptionHistory" ADD CONSTRAINT "DriveEligibilityExceptionHistory_exceptionId_fkey" FOREIGN KEY ("exceptionId") REFERENCES "DriveEligibilityException"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DriveEligibilityExceptionHistory" ADD CONSTRAINT "DriveEligibilityExceptionHistory_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DriveEligibilityExceptionHistory" ADD CONSTRAINT "DriveEligibilityExceptionHistory_driveId_fkey" FOREIGN KEY ("driveId") REFERENCES "PlacementDrive"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DriveEligibilityExceptionHistory" ADD CONSTRAINT "DriveEligibilityExceptionHistory_performedByUserId_fkey" FOREIGN KEY ("performedByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
