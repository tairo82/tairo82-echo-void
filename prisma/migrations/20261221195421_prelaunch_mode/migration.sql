-- AlterTable
ALTER TABLE "ServerSettings" ADD COLUMN     "launchDate" DATE,
ADD COLUMN     "serverLaunched" BOOLEAN NOT NULL DEFAULT false;

-- Сервер ещё не открыт: убираем заготовки, которые выдавали проект за запущенный.
-- Каждое изменение затрагивает только нетронутые данные из стартового seed.

-- Сезон I был «активен» с 14 ноября 2026 — возвращаем статус «скоро», дата будет объявлена
UPDATE "Season" SET "status" = 'UPCOMING', "startDate" = NULL
WHERE "number" = 1 AND "status" = 'ACTIVE' AND "startDate" = '2026-11-14T00:00:00.000Z';

-- Примеры событий сезона с датами, которых ещё не было
DELETE FROM "SeasonEvent"
WHERE "seasonId" IN (SELECT "id" FROM "Season" WHERE "number" = 1)
  AND "title" IN ('Открытие сезона', 'Звук в ночи', 'Архив найден', 'Первый Ритуал', 'Обновление «Резонанс»', 'Голоса в камне')
  AND "date" >= '2026-11-14' AND "date" < '2026-12-02';

-- Примеры новостей о прошедших событиях: снимаем с публикации (вернуть можно в админке)
UPDATE "News" SET "published" = false, "pinned" = false
WHERE "slug" IN ('otkrytie-pervogo-sezona', 'obnovlenie-rezonans', 'pervyy-ritual', 'sobytie-golosa-v-kamne', 'konkurs-postroek-shramy', 'tehnicheskie-raboty');
