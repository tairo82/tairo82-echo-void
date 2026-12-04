# Эхо Пустоты — официальный сайт

> «Каждый звук оставляет след. Даже тишина».

Официальный сайт Minecraft-проекта «Эхо Пустоты».

## Что есть на сайте

**Публичная часть**

- Главная: hero, статус сервера, о проекте, особенности, текущий сезон, новости, история, статистика, Discord, FAQ.
- Страница сервера с реальным статусом.
- Сезоны и полная страница Сезона I.
- Энциклопедия лора с секретными материалами.
- Новости: поиск, фильтры, сортировка.
- Документы с поиском.
- Публичные профили игроков.

**Аккаунт и игровой сервер**

- Регистрация с подтверждением email, вход, сброс пароля, выход со всех устройств.
- Личный кабинет: профиль, аватар, достижения, статистика, сюжетный прогресс, уведомления, сессии.
- Привязка Minecraft-аккаунта с подтверждением владения через игровой сервер (`/link КОД`).
- API для плагина игрового сервера с HMAC-подписью: привязка, достижения, сюжетные флаги, статистика.

**Администрирование**

- Админ-панель: новости, сезоны и хронология, лор, сюжетные флаги, достижения, игроки (роли, блокировки, выдача достижений), документы, FAQ, настройки, журнал аудита.
- Пять ролей с раздельными правами, проверка прав на сервере.
- SEO: метаданные, Open Graph-изображения, sitemap, robots, manifest.

**Технологии:** Next.js 16, React 19, TypeScript, Tailwind CSS 4, Framer Motion, Prisma 7, PostgreSQL, Zod.

## Быстрый старт

```bash
npm install
cp .env.example .env        # заполните DATABASE_URL, AUTH_SECRET, SEED_OWNER_*
npm run db:migrate
npm run db:seed
npm run dev                 # http://localhost:3000, админка: /admin
```

## Документация

| Документ | О чём |
|---|---|
| [documentation/SETUP.md](documentation/SETUP.md) | Локальный запуск, тесты |
| [documentation/DEPLOYMENT.md](documentation/DEPLOYMENT.md) | Развёртывание в production |
| [documentation/ARCHITECTURE.md](documentation/ARCHITECTURE.md) | Структура и принципы |
| [documentation/SECURITY.md](documentation/SECURITY.md) | Роли, права, меры защиты |
| [documentation/INTEGRATIONS.md](documentation/INTEGRATIONS.md) | Статус сервера, API плагина, Discord, почта |
| [documentation/ROADMAP.md](documentation/ROADMAP.md) | Английская версия, заявки, голосования, ивенты |
| [PROGRESS.md](PROGRESS.md) | Ход работ по этапам |

## Скрипты

| Команда | Действие |
|---|---|
| `npm run dev` / `build` / `start` | Разработка, сборка, запуск |
| `npm run typecheck` | Проверка типов |
| `npm test` | Модульные тесты |
| `npm run test:e2e` | Smoke-тест через Playwright (см. SETUP.md) |
| `npm run db:migrate` / `db:deploy` / `db:seed` / `db:studio` | Работа с базой |
