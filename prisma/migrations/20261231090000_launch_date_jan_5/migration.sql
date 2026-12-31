-- Открытие сервера перенесено: 5 января 2027 года в 18:00 по Москве = 15:00 UTC
-- (по просьбе владельца проекта). Дальше меняется в Админке → Настройки.
INSERT INTO "ServerSettings" ("id", "launchDate", "updatedAt")
VALUES (1, TIMESTAMP '2027-01-05 15:00:00', NOW())
ON CONFLICT ("id") DO UPDATE SET "launchDate" = TIMESTAMP '2027-01-05 15:00:00', "updatedAt" = NOW();
