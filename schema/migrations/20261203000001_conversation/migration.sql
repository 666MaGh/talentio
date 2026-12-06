-- The conversation with an Applicant: outbound and inbound mail, so a reply to
-- a message lands on the application instead of in someone's private inbox.
CREATE TABLE "Message" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "direction" TEXT NOT NULL,
    "fromAddr" TEXT NOT NULL,
    "toAddr" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "text" TEXT NOT NULL DEFAULT '',
    "sentBy" TEXT,
    "resendId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "readAt" DATETIME,
    CONSTRAINT "Message_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "Candidate" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "Message_resendId_key" ON "Message"("resendId");
CREATE INDEX "Message_applicationId_createdAt_idx" ON "Message"("applicationId", "createdAt");
CREATE INDEX "Message_tenantId_direction_readAt_idx" ON "Message"("tenantId", "direction", "readAt");

-- Whether a Recruiter wants a mail copy when an Applicant replies.
ALTER TABLE "Membership" ADD COLUMN "notifyOnReply" BOOLEAN NOT NULL DEFAULT true;
