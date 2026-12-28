-- Дата открытия теперь хранит и время. Прежние значения (только день)
-- становятся полуночью по Москве (UTC+3).
ALTER TABLE "ServerSettings"
  ALTER COLUMN "launchDate" TYPE TIMESTAMP(3) USING ("launchDate"::timestamp - INTERVAL '3 hours');

-- Открытие сервера: 3 января 2027 года в 18:00 по Москве = 15:00 UTC
-- (по просьбе владельца проекта). Дальше меняется в Админке → Настройки.
INSERT INTO "ServerSettings" ("id", "launchDate", "updatedAt")
VALUES (1, TIMESTAMP '2027-01-03 15:00:00', NOW())
ON CONFLICT ("id") DO UPDATE SET "launchDate" = TIMESTAMP '2027-01-03 15:00:00', "updatedAt" = NOW();
