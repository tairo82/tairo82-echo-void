# Конфигурация лаунчера

Все встроенные настройки лежат в папке `config/` и попадают в сборку как `resources/config/`.
Удалённые JSON-файлы позволяют менять новости и параметры сервера **без выпуска новой версии**.

## `config/launcher.config.json`

| Поле | Назначение |
|---|---|
| `microsoft.clientId` | Client ID приложения Azure (см. [AUTH_SETUP.md](AUTH_SETUP.md)). Пусто — кнопка входа неактивна, показывается пояснение. |
| `microsoft.redirectUri` | Redirect URI, зарегистрированный в Azure (по умолчанию `nativeclient`). |
| `news.url` | HTTPS-URL JSON-ленты новостей. Пусто — показываются встроенные новости из `config/news.json`. |
| `instances.remoteUrl` | HTTPS-URL удалённого описания инстансов (сервер, версия, моды). Пусто — используется `config/instances.json`. |
| `updates.manifestUrl` | HTTPS-URL манифеста обновлений `latest.json` (см. [UPDATES.md](UPDATES.md)). Пусто — обновления отключены. |
| `trustedHosts` | Дополнительные доверенные хосты для загрузок (новости, обновления). Хосты из трёх URL выше добавляются автоматически. |

## Адрес сервера — `config/instances.json`

> **Обязательно перед раздачей игрокам:** впишите адрес сервера в `server.host`.

```json
{
  "instances": [
    {
      "id": "echo-of-the-void",
      "name": "Эхо Пустоты",
      "description": "…",
      "minecraftVersion": "26.3",
      "loader": { "type": "fabric", "version": "0.20.1" },
      "server": { "host": "play.your-domain.ru", "port": 25565 },
      "modChannels": ["release", "beta"],
      "mods": [
        { "project": "simple-voice-chat", "role": "voice",   "version": "latest", "required": true },
        { "project": "emotecraft",        "role": "emotes",  "version": "latest", "required": true },
        { "project": "fabric-api",        "role": "library", "version": "latest", "required": true }
      ]
    }
  ]
}
```

- `server.host` поддерживает SRV-записи (`_minecraft._tcp.<host>`), если порт 25565.
- Статус и онлайн берутся по стандартному протоколу Server List Ping — отдельный API не нужен.
- При включённой настройке «Сразу подключаться к серверу» игра стартует сразу в мультиплеер (Quick Play).
- `minecraftVersion` — версия из официального манифеста Mojang. При смене версии проверьте, что
  моды и Fabric её поддерживают (Fabric Meta / Modrinth), иначе лаунчер сообщит о несовместимости.
- `mods[].version`: `latest` — свежая совместимая версия из разрешённых каналов `modChannels`;
  либо точный ID/номер версии Modrinth для фиксации (рекомендуется, чтобы совпасть с плагином на сервере).
  Обязательные зависимости (например, Player Animation Library для Emotecraft) подтягиваются автоматически.
- `loader.version` — конкретная версия Fabric Loader или `latest` (последняя стабильная).

### Удалённая конфигурация инстансов

Положите такой же JSON по HTTPS (например, в GitHub-репозиторий, `raw.githubusercontent.com`) и укажите URL в
`instances.remoteUrl`. Лаунчер скачивает его при старте, **строго валидирует** каждое поле
(идентификаторы, хост, порт, версии) и кэширует последнюю удачную копию для офлайн-режима.
Некорректный файл игнорируется — используется кэш или встроенная конфигурация.

Сюда же в будущем добавляются партнёрские проекты: новый объект в массиве `instances` — и он появится
на вкладке «Инстансы» у всех игроков.

## Лента новостей

Формат (пример — [remote-examples/news.json](remote-examples/news.json)):

```json
{ "items": [ { "id": "…", "title": "…", "date": "2026-12-10T18:00:00Z",
               "description": "…", "image": "https://…/img.jpg", "url": "https://…", "tag": "Сезон" } ] }
```

- Текст выводится **только как текст** (HTML не интерпретируется), картинки — только по HTTPS,
  ссылки открываются в системном браузере и только `http(s)://`.
- До 50 новостей, сортировка по дате. При недоступности ленты показываются встроенные новости.

## Локальные данные игрока

| Что | Установщик | Портативная версия |
|---|---|---|
| Настройки, аккаунты, журналы | `%APPDATA%\Echo of the Void Launcher\` | `<папка exe>\EchoOfTheVoid-Data\` |
| Игра (версии, библиотеки, ассеты, Java) | `%APPDATA%\.echoofthevoid\` (меняется в настройках) | `<папка exe>\EchoOfTheVoid-Data\game\` |
| Мир/моды/скриншоты инстанса | `<папка игры>\instances\echo-of-the-void\` | то же |

Эти данные **не удаляются** при обновлении и при удалении программы.
