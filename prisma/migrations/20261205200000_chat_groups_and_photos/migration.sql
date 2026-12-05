-- Группы и фото в личных сообщениях.
-- Диалог из пары (userAId/userBId) превращается в беседу с участниками.
-- Существующие личные переписки переносятся без потерь.

-- CreateEnum
CREATE TYPE "ConversationKind" AS ENUM ('DIRECT', 'GROUP');

-- Новые колонки беседы
ALTER TABLE "Conversation"
ADD COLUMN     "directKey" TEXT,
ADD COLUMN     "kind" "ConversationKind" NOT NULL DEFAULT 'DIRECT',
ADD COLUMN     "ownerId" TEXT,
ADD COLUMN     "title" TEXT;

-- CreateTable
CREATE TABLE "ConversationParticipant" (
    "conversationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "lastReadAt" TIMESTAMP(3),
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ConversationParticipant_pkey" PRIMARY KEY ("conversationId","userId")
);

-- Перенос данных: оба собеседника становятся участниками, отметки прочтения сохраняются
INSERT INTO "ConversationParticipant" ("conversationId", "userId", "lastReadAt", "joinedAt")
SELECT "id", "userAId", "aReadAt", "createdAt" FROM "Conversation";

INSERT INTO "ConversationParticipant" ("conversationId", "userId", "lastReadAt", "joinedAt")
SELECT "id", "userBId", "bReadAt", "createdAt" FROM "Conversation";

UPDATE "Conversation" SET "directKey" = "userAId" || ':' || "userBId";

-- Старая схема пары больше не нужна
ALTER TABLE "Conversation" DROP CONSTRAINT "Conversation_userAId_fkey";
ALTER TABLE "Conversation" DROP CONSTRAINT "Conversation_userBId_fkey";
DROP INDEX "Conversation_userAId_lastMessageAt_idx";
DROP INDEX "Conversation_userAId_userBId_key";
DROP INDEX "Conversation_userBId_lastMessageAt_idx";
ALTER TABLE "Conversation" DROP COLUMN "aReadAt",
DROP COLUMN "bReadAt",
DROP COLUMN "userAId",
DROP COLUMN "userBId";

-- Фото и служебные строки
ALTER TABLE "DirectMessage" ADD COLUMN     "imageHeight" INTEGER,
ADD COLUMN     "imagePath" TEXT,
ADD COLUMN     "imageWidth" INTEGER,
ADD COLUMN     "system" BOOLEAN NOT NULL DEFAULT false,
ALTER COLUMN "body" SET DEFAULT '';

-- CreateIndex
CREATE INDEX "ConversationParticipant_userId_idx" ON "ConversationParticipant"("userId");
CREATE UNIQUE INDEX "Conversation_directKey_key" ON "Conversation"("directKey");
CREATE INDEX "Conversation_lastMessageAt_idx" ON "Conversation"("lastMessageAt");

-- AddForeignKey
ALTER TABLE "Conversation" ADD CONSTRAINT "Conversation_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ConversationParticipant" ADD CONSTRAINT "ConversationParticipant_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "Conversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ConversationParticipant" ADD CONSTRAINT "ConversationParticipant_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
