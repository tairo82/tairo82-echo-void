# Интеграции

Сайт не имитирует интеграции. Если интеграция не настроена, соответствующий блок показывает честный статус: «Данные недоступны» или «не подключено».

| Интеграция | Как включается | Что делает без настройки |
|---|---|---|
| Статус Minecraft-сервера | Админка → Настройки: адрес, порт, «Показывать статус» | Показывает «Данные недоступны» |
| API игрового сервера (плагин) | `MINECRAFT_INTEGRATION_SECRET` | Отвечает `503 integration_disabled` |
| Discord: число участников | Админка → Настройки: ссылка-приглашение Discord | Блок Discord без цифр |
| Discord: анонсы новостей | `DISCORD_NEWS_WEBHOOK_URL` | Анонс не отправляется |
| Почта (SMTP) | `SMTP_*`, `MAIL_FROM` | dev: письмо в консоли сервера; prod: пользователь видит, что письмо не отправлено |

---

## 1. Статус сервера (Server List Ping)

- Реализация: `lib/minecraft/ping.ts` и `lib/minecraft/protocol.ts`.
- Используется стандартный протокол Minecraft Java Edition Server List Ping по TCP.
- Перед подключением выполняется поиск SRV-записи `_minecraft._tcp.<host>`.
- Тайм-аут 4 секунды.
- Результат кэшируется на 30 секунд (`lib/minecraft/status.ts`).

Публичный эндпоинт: `GET /api/server-status`. Лимит: 60 запросов в минуту на IP.

Поле `state` принимает значения `online`, `offline` или `unavailable`. Для `offline`/`unavailable` поле `reason` объясняет причину: `disabled`, `dns`, `timeout` или `unreachable`. Точная форма ответа описана в `types/server.ts`.

Онлайн никогда не подставляется вручную. Цифра на сайте — это всегда ответ сервера.

## 2. API игрового сервера

Плагин или мод на игровом сервере обращается к сайту:

```
POST {APP_URL}/api/integrations/minecraft/{action}
Content-Type: application/json
X-EV-Timestamp: <unix-время в секундах>
X-EV-Nonce:     <уникальная строка, 16–128 символов [A-Za-z0-9_-]>
X-EV-Signature: <hex HMAC-SHA256>
```

Подпись вычисляется так:

```
signature = hex( HMAC_SHA256( MINECRAFT_INTEGRATION_SECRET, timestamp + "." + nonce + "." + rawBody ) )
```

Правила проверки:

- Расхождение часов не больше ±300 секунд.
- Каждый nonce принимается один раз; повтор даёт `409 replay`.
- Тело запроса не больше 256 КБ.
- Общий лимит — 600 запросов в минуту.
- Подпись сравнивается за постоянное время.

Эталонный клиент: `scripts/minecraft-api-client.mjs`.

```bash
node scripts/minecraft-api-client.mjs ping '{}'
```

Пример на Java (Bukkit/Paper):

```java
String ts = String.valueOf(System.currentTimeMillis() / 1000);
String nonce = UUID.randomUUID().toString().replace("-", "");
Mac mac = Mac.getInstance("HmacSHA256");
mac.init(new SecretKeySpec(secret.getBytes(UTF_8), "HmacSHA256"));
String sig = HexFormat.of().formatHex(mac.doFinal((ts + "." + nonce + "." + body).getBytes(UTF_8)));
// отправить POST с заголовками X-EV-Timestamp, X-EV-Nonce, X-EV-Signature
```

### Действия

| action | Тело | Успех | Ошибки |
|---|---|---|---|
| `ping` | `{}` | `{ ok, time }` | — |
| `link` | `{ code, uuid, nickname }` | `{ ok, handle }` | `404 code_not_found`, `410 code_expired`, `403 nickname_mismatch`, `409 uuid_already_linked`, `409 user_already_linked` |
| `achievement` | `{ uuid, key, action?: "grant" \| "revoke" }` | `{ ok, created }` / `{ ok, revoked }` | `404 player_not_linked`, `404 achievement_not_found` |
| `story` | `{ uuid, flag }` | `{ ok, created }` | `404 player_not_linked`, `404 flag_not_found` |
| `stats` | `{ uuid, nickname?, stats: { playtimeMinutes, deaths, mobKills, playerKills, blocksMined, blocksPlaced, distanceWalkedM, riftsClosed, artifactsFound, questsCompleted, extra? } }` | `{ ok }` | `404 player_not_linked` |

Ошибки, общие для всех действий:

- `400 invalid_payload` / `invalid_json`
- `401 bad_request` / `bad_signature`
- `404 unknown_action`
- `409 replay`
- `413 too_large`
- `429 rate_limited`
- `500 internal_error`
- `503 integration_disabled`

Статистика передаётся абсолютными значениями, а не приращениями. Поэтому повторная отправка безопасна.

### Привязка Minecraft-аккаунта: как подтверждается владение

1. На странице «Аккаунт → Minecraft» пользователь вводит свой ник.
2. Сайт выдаёт одноразовый код из 8 символов. Код живёт 15 минут, в БД хранится только его SHA-256 хэш.
3. Игрок заходит на сервер **под этим ником** и вводит `/link КОД`.
4. Плагин отправляет действие `link` с `uuid` и `nickname`. Оба значения сервер берёт из сессии игрока, а не из ввода пользователя.
5. Сайт сверяет код и ник. Привязка создаётся только при совпадении, и только если этот UUID ещё никому не принадлежит.

Указать чужой UUID на сайте нельзя: UUID приходит только от игрового сервера, а запрос подписан секретом.

### Сюжетные флаги и секретный лор

У статьи лора может быть «флаг разблокировки» (см. админку: Лор и Сюжетные флаги).

- Пока у пользователя нет этого флага, статья видна в списке закрытой карточкой без заголовка.
- Получить флаг можно двумя способами: плагин отправляет `story` с ключом флага, или модератор выдаёт флаг вручную.
- Заготовленные флаги Сезона I: `s1.first_rift_sealed`, `s1.monolith_heard`, `s1.archive_opened`.

### Что нужно от плагина

- Команда `/link <код>`, которая вызывает `link`.
- Выдача достижений по игровым событиям (`achievement`) с ключами из админки.
- Отправка сюжетных флагов при прохождении событий (`story`).
- Периодическая отправка статистики, например раз в 5 минут и при выходе игрока (`stats`).
- Секрет хранится только в конфиге плагина, его нельзя отдавать игрокам.

## 3. Discord

- **Число участников.** Берётся из публичного API приглашений, `GET https://discord.com/api/v10/invites/{code}?with_counts=true`, с кэшем 10 минут. Ссылка задаётся в Админке → Настройки. Если API недоступен, цифры не показываются.
- **Анонсы новостей.** При первой публикации новости, в канал отправляется embed через webhook из `DISCORD_NEWS_WEBHOOK_URL`. Упоминания отключены (`allowed_mentions`).

## 4. Почта

- Используется nodemailer, транспорт настраивается переменными `SMTP_*`.
- Письма: подтверждение email (ссылка живёт 24 часа) и сброс пароля (1 час).
- Токены одноразовые, в БД хранятся только их хэши.
- Ответ на «Забыли пароль» одинаков для существующих и несуществующих адресов, поэтому по нему нельзя узнать, зарегистрирован ли email.
