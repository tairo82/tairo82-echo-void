# Локальный запуск

## Требования

- Node.js 22 или новее, npm 10 или новее
- PostgreSQL 15 или новее (проверено на 16)

## Шаги

```bash
# 1. Зависимости. Prisma Client сгенерируется автоматически (postinstall)
npm install

# 2. База данных
createuser -P echo          # пароль, например echo_dev_password
createdb -O echo echo_void

# 3. Переменные окружения
cp .env.example .env
#   DATABASE_URL="postgresql://echo:echo_dev_password@localhost:5432/echo_void?schema=public"
#   AUTH_SECRET=$(openssl rand -base64 48)
#   SEED_OWNER_EMAIL / SEED_OWNER_PASSWORD (не короче 10 символов) — первый владелец

# 4. Схема и стартовый контент
npm run db:migrate          # применит миграции
npm run db:seed             # роли, владелец, сезоны, лор, достижения, новости, документы

# 5. Запуск
npm run dev                 # http://localhost:3000
```

Админка доступна по адресу `/admin`. Войдите под владельцем из `SEED_OWNER_*`.

В админке, в разделе «Настройки», укажите адрес сервера. Пока там стоит `play.example.com`, статус сервера честно показывает «Данные недоступны».

## Почта при разработке

Если `SMTP_HOST` не задан, письма не отправляются, а печатаются в консоли `npm run dev`. Там же выводятся ссылки подтверждения и сброса пароля.

## Проверка интеграции с игровым сервером без плагина

```bash
# в .env: MINECRAFT_INTEGRATION_SECRET=<любая длинная строка>
node scripts/minecraft-api-client.mjs ping '{}'
# Аккаунт → Minecraft → получить код, затем:
node scripts/minecraft-api-client.mjs link '{"code":"КОД","uuid":"069a79f4-44e9-4726-a5be-fca90e38aaf5","nickname":"ВашНик"}'
node scripts/minecraft-api-client.mjs story '{"uuid":"069a79f4-44e9-4726-a5be-fca90e38aaf5","flag":"s1.archive_opened"}'
```

## Проверки

```bash
npm run typecheck   # TypeScript
npm test            # модульные тесты (Vitest)
npm run build       # production-сборка

# E2E smoke-тест на Playwright: нужен запущенный сайт и установленный playwright
npm i -D playwright && npx playwright install chromium
OWNER_EMAIL=... OWNER_PASSWORD=... npm run test:e2e     # BASE_URL по умолчанию http://localhost:3000
```

Smoke-тест создаёт тестового пользователя и тестовую новость. Новость он удаляет сам. При падении скриншоты сохраняются в `tests/e2e/screenshots/`.

Ограничения частоты попыток (вход, регистрация) хранятся в памяти процесса. Если при многократных прогонах тесты упираются в лимит, перезапустите сервер.

## Полезное

- `npm run db:studio` — Prisma Studio для просмотра базы.
- `node scripts/generate-art.mjs` — заново генерирует процедурные SVG-обложки в `public/images`.
