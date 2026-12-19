-- AlterTable
ALTER TABLE "Lead" ADD COLUMN     "lastReturnedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "Lead_department_date_idx" ON "Lead"("department", "date");

-- CreateIndex
CREATE INDEX "LeadComment_leadId_idx" ON "LeadComment"("leadId");

-- CreateIndex
CREATE INDEX "LeadComment_type_createdAt_idx" ON "LeadComment"("type", "createdAt");
