# Архитектура

## Стек

| Слой | Технологии |
|---|---|
| Фреймворк | Next.js 16 (App Router, Server Components, Server Actions), React 19 |
| Язык | TypeScript (strict) |
| Стили | Tailwind CSS 4: токены темы в `styles/globals.css`, через `@theme` |
| Анимации | Framer Motion (появление при скролле, переходы); частицы на Canvas |
| Данные | PostgreSQL + Prisma 7 (адаптер `@prisma/adapter-pg`, клиент генерируется в `lib/generated/prisma`) |
| Валидация | Zod 4, одни и те же схемы для всех форм и API |
| Пароли | Argon2id (`@node-rs/argon2`) |
| Изображения | sharp: перекодирование загрузок в WebP |
| Markdown | react-markdown + remark-gfm, сырой HTML запрещён |
| Тесты | Vitest (модульные), Playwright (smoke) |

## Структура

```
app/                 маршруты
  (site)/            публичный сайт: главная, сервер, сезоны, лор, новости, документы, игроки
    (auth)/          вход, регистрация, подтверждение email, сброс пароля
    account/         личный кабинет
  admin/             панель администрации (отдельный layout)
  api/               server-status, integrations/minecraft/[action]
  media/[...path]    раздача загруженных файлов
  sitemap.ts, robots.ts, manifest.ts, opengraph-image.tsx
components/          переиспользуемые UI-компоненты (ui/, layout/, effects/, content/, admin/)
features/            предметная логика: запросы, серверные действия, формы (auth, account, admin, news, lore, …)
lib/                 инфраструктура: db, auth, валидация, лимиты, почта, загрузки, аудит, SEO, minecraft, integrations
prisma/              schema.prisma, миграции, seed и стартовый контент (seed-content/)
public/images/       процедурные SVG-иллюстрации (scripts/generate-art.mjs)
styles/              глобальные стили и тема
types/               общие типы
tests/               unit/ и e2e/
documentation/       эта документация
proxy.ts             быстрый редирект неавторизованных с /account и /admin (Next 16 proxy)
```

## Принципы

1. **Сервер — источник истины.** Права проверяются в каждом серверном действии (`assertPermission`) и на каждой странице админки (`requirePermission`). `proxy.ts` — только удобный редирект, а не защита.
2. **Без выдуманных данных.** Онлайн берётся из реального пинга сервера, участники Discord — из реального API. Пустые разделы показывают пустое состояние, а не заглушки.
3. **Контент в базе.** Новости, сезоны, лор, документы, FAQ, достижения и настройки редактируются в админке. Seed только наполняет пустую базу и не перезаписывает правки.
4. **Каждое действие персонала пишется в журнал** (`AuditLog`, раздел «Журнал» в админке).

## Модель данных (кратко)

- **Доступ:** `Role` ↔ `Permission` (через `RolePermission`), `User`, `Account` (хэш пароля), `Session` (хэш токена), `VerificationToken`.
- **Minecraft:** `MinecraftProfile` (UUID уникален), `MinecraftLinkRequest` (хэш кода), `PlayerStatistics`.
- **Контент:** `News`, `Season` + `SeasonEvent` + `SeasonImage`, `LoreArticle` (+ `Character`, `Artifact`), `DocPage`, `FaqItem`.
- **Сюжет:** `StoryFlag`, `UserStoryFlag`. Статья лора с `unlockFlagId` скрыта, пока у пользователя нет этого флага.
- **Достижения:** `Achievement` (5 редкостей, скрытые достижения), `UserAchievement` (источник выдачи, видимость).
- **Личные сообщения и группы:**
  - `Conversation` с типом `DIRECT` или `GROUP`. Для личного диалога уникальный `directKey` (пара id), поэтому одна пара игроков — один диалог. У группы есть название и владелец.
  - `ConversationParticipant` хранит участников и отметку прочтения у каждого.
  - `DirectMessage` содержит текст, необязательное фото (`imagePath`, размеры) и флаг `system` для служебных строк («… приглашает в группу»).
  - `UserBlock` — блокировки.
  - Адреса: `/account/messages/<id>` — беседа, `/account/messages/to/<ник>` — открыть диалог с игроком, `/account/messages/new` — создать группу. Новые сообщения подгружаются через `GET /api/messages/<id>?after=…` раз в 4 секунды.
- **Система:** `ServerSettings` (одна строка), `MediaFile`, `AuditLog`, `UserActivity`, `Notification`, `IntegrationNonce`.

## Интернационализация

Тексты интерфейса сейчас на русском, подписи перечислений собраны в `lib/labels.ts`. Как добавить английскую версию, описано в [ROADMAP.md](ROADMAP.md).
