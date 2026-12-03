CREATE TABLE "ChatThread" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "shop" TEXT NOT NULL,
    "visitorKey" TEXT NOT NULL,
    "lastMessageAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "ChatMessage" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "threadId" INTEGER NOT NULL,
    "sender" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ChatMessage_threadId_fkey" FOREIGN KEY ("threadId") REFERENCES "ChatThread" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "ChatThread_shop_visitorKey_key" ON "ChatThread"("shop", "visitorKey");
CREATE INDEX "ChatThread_shop_lastMessageAt_id_idx" ON "ChatThread"("shop", "lastMessageAt", "id");
CREATE UNIQUE INDEX "ChatMessage_threadId_sender_clientId_key" ON "ChatMessage"("threadId", "sender", "clientId");
CREATE INDEX "ChatMessage_threadId_id_idx" ON "ChatMessage"("threadId", "id");
CREATE INDEX "ChatMessage_sender_createdAt_idx" ON "ChatMessage"("sender", "createdAt");
