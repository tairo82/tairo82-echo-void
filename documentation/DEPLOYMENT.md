# Развёртывание

Сайт — это обычное Node.js-приложение (Next.js `next start`) с PostgreSQL. Ниже рекомендуемый вариант для VPS. Подойдёт и любой PaaS, где есть постоянный диск для загрузок.

## Быстрый вариант: Railway

В репозитории уже есть `railway.json`: Railway сам выполнит миграции, начальное заполнение и запуск (`npm run start:railway`).

1. Зайдите на railway.com через GitHub. Выберите **New Project → Deploy from GitHub repo** и укажите этот репозиторий.
2. В настройках сервиса укажите ветку **Settings → Source → Branch**: `website`.
3. Добавьте базу: **+ Create → Database → PostgreSQL**.
4. В **Variables** сервиса сайта задайте:
   - `DATABASE_URL` = `${{Postgres.DATABASE_URL}}`
   - `AUTH_SECRET` — 48 или больше случайных символов
   - `SEED_OWNER_EMAIL`, `SEED_OWNER_PASSWORD` — вход владельца в админку
5. Включите публичный адрес: **Settings → Networking → Generate Domain**. Пока `APP_URL` не задан, сайт сам берёт адрес из `RAILWAY_PUBLIC_DOMAIN`.
6. Подключите Volume с путём `/data` и задайте `UPLOAD_DIR=/data/uploads`. Без этого загруженные картинки пропадают после каждого деплоя.
7. После первого входа в админку удалите `SEED_OWNER_PASSWORD`.

## 1. Сервер

- Ubuntu 22.04 или новее, Node.js 22, PostgreSQL 16, nginx (или Caddy), systemd.
- Не меньше 1 ГБ RAM: сборка Next.js требовательна к памяти.

## 2. Переменные окружения (production)

| Переменная | Обязательна | Комментарий |
|---|---|---|
| `DATABASE_URL` | да | Строка подключения PostgreSQL |
| `APP_URL` | да | `https://ваш-домен`, без `/` в конце. Нужна для писем, sitemap и OG |
| `AUTH_SECRET` | да | `openssl rand -base64 48` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_SECURE`, `MAIL_FROM` | да для регистрации | Без SMTP пользователи не получат письмо подтверждения |
| `UPLOAD_DIR` | да | Постоянный каталог вне репозитория, например `/var/lib/echo-void/uploads` |
| `UPLOAD_MAX_MB` | нет | По умолчанию 8 |
| `MINECRAFT_INTEGRATION_SECRET` | нет | Включает API игрового сервера |
| `DISCORD_NEWS_WEBHOOK_URL` | нет | Включает анонсы новостей в Discord |
| `SEED_OWNER_*` | только для первого seed | После создания владельца уберите пароль из окружения |

Не храните `.env` в git. В production cookie сессии называется `__Host-ev_session` и требует HTTPS.

## 3. Сборка и запуск

```bash
git clone <repo> /opt/echo-void && cd /opt/echo-void
npm ci
npm run db:deploy          # применить миграции (без генерации новых)
npm run db:seed            # один раз: роли, владелец и стартовый контент (идемпотентно)
npm run build
npm run start -- -p 3000
```

systemd-юнит `/etc/systemd/system/echo-void.service`:

```ini
[Unit]
Description=Echo Void website
After=network.target postgresql.service

[Service]
WorkingDirectory=/opt/echo-void
EnvironmentFile=/opt/echo-void/.env
ExecStart=/usr/bin/npm run start -- -p 3000
Restart=always
User=echovoid
Environment=NODE_ENV=production

[Install]
WantedBy=multi-user.target
```

## 4. Обратный прокси (nginx)

```nginx
server {
  server_name echo-void.example;
  client_max_body_size 12m;
  location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Real-IP $remote_addr;
  }
}
```

Сертификат выпускается через `certbot --nginx`.

Лимиты запросов определяют IP клиента по `X-Forwarded-For` и `X-Real-IP`. Поэтому приложение должно быть доступно **только** через прокси: порт 3000 закрывается фаерволом.

## 5. Обновление

```bash
git pull && npm ci && npm run db:deploy && npm run build && sudo systemctl restart echo-void
```

## 6. Резервные копии

- База: `pg_dump echo_void > backup.sql` по cron.
- Загрузки: каталог `UPLOAD_DIR`.

## 7. Масштабирование

- Лимиты запросов и кэш статуса сервера хранятся в памяти одного процесса. Для одного инстанса этого достаточно.
- Для нескольких инстансов замените `lib/rate-limit.ts` на хранилище в Redis. Интерфейс функции `rateLimit()` при этом не меняется.
- Загрузки нужно вынести в общий диск или S3-совместимое хранилище. Для этого замените реализацию в `lib/uploads.ts` и роут `app/media/[...path]`.

## 8. Чек-лист перед запуском

- [ ] HTTPS работает, `APP_URL` указывает на https-домен.
- [ ] SMTP настроен: зарегистрируйтесь тестовым адресом и проверьте, что письмо пришло.
- [ ] Админка → Настройки: адрес сервера, версия, ссылки на Discord, Telegram и YouTube, OG-изображение.
- [ ] Пароль владельца изменён, `SEED_OWNER_PASSWORD` удалён из окружения.
- [ ] Порт приложения закрыт снаружи.
- [ ] Резервное копирование настроено.
