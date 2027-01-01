CREATE TABLE "AdminNotification" (
    "id" TEXT NOT NULL,
    "adminId" TEXT NOT NULL,
    "kind" VARCHAR(40) NOT NULL,
    "resourceId" VARCHAR(100) NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "href" VARCHAR(300) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "readAt" TIMESTAMPTZ(3),
    CONSTRAINT "AdminNotification_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AdminNotification_adminId_kind_resourceId_key" ON "AdminNotification"("adminId", "kind", "resourceId");
CREATE INDEX "AdminNotification_adminId_readAt_createdAt_idx" ON "AdminNotification"("adminId", "readAt", "createdAt");

ALTER TABLE "AdminNotification" ADD CONSTRAINT "AdminNotification_adminId_fkey"
FOREIGN KEY ("adminId") REFERENCES "Admin"("id") ON DELETE CASCADE ON UPDATE CASCADE;
