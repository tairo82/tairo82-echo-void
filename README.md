# Эхо Пустоты Launcher · Echo of the Void Launcher

Официальный Minecraft-лаунчер проекта **«Эхо Пустоты»** для Windows 10/11 x64.

- Вход только через официальный **Microsoft OAuth** с проверкой лицензии Minecraft: Java Edition, несколько аккаунтов, токены зашифрованы DPAPI.
- Собственный движок запуска: загрузка Minecraft, библиотек, ассетов и **Java от Mojang** из официальных источников, проверка SHA-1/SHA-512, восстановление файлов, корректные аргументы запуска, автоподключение к серверу.
- Сервер на **Minecraft 1.21.1 + NeoForge**: лаунчер сам устанавливает NeoForge (как официальный установщик — с прогоном процессоров) и клиентские компоненты **Simple Voice Chat** и **Emotecraft** с проверкой совместимости. Ничего лишнего. Поддерживаются также Fabric и vanilla — меняется одной строкой конфигурации.
- **Чат игроков**: общий чат и личные сообщения прямо в лаунчере, вход по аккаунту Minecraft, модерация ([docs/CHAT.md](docs/CHAT.md)).
- Статус сервера и онлайн по протоколу Minecraft (без отдельного API), удалённые новости и конфигурация, собственная система обновлений с проверкой SHA-256.
- Тёмный «космический» интерфейс на React + Tailwind, русский и английский языки.

![Главная](docs/screenshots/home.png)

![Minecraft 1.21.1 + NeoForge, запущенный лаунчером](docs/screenshots/game-neoforge-1.21.1.png)

## Быстрый старт

```bash
npm ci
npm run dev        # режим разработки (Vite + Electron)
npm test           # модульные тесты
npm run dist:win   # Windows: release/EchoOfTheVoid-Setup.exe и release/EchoOfTheVoid-Portable.exe
```

Требуется Node.js 22+. Сборка Windows-exe возможна и на Linux/macOS (Wine не нужен), подробности — [docs/BUILD_WINDOWS.md](docs/BUILD_WINDOWS.md).

## Перед раздачей игрокам

1. Адрес сервера → `config/instances.json` (`server.host`).
2. Client ID Azure, одобренный Mojang → `config/launcher.config.json` ([docs/AUTH_SETUP.md](docs/AUTH_SETUP.md)).
3. Сервер чата и его адрес ([docs/CHAT.md](docs/CHAT.md)) — по желанию.
4. URL новостей и манифеста обновлений ([docs/CONFIGURATION.md](docs/CONFIGURATION.md), [docs/UPDATES.md](docs/UPDATES.md)).
5. `npm run dist:win` и публикация по [docs/DISTRIBUTION.md](docs/DISTRIBUTION.md).

## Технологии

Electron 45 · TypeScript (strict) · React 19 · Tailwind CSS 4 · Vite 8 · esbuild · electron-builder 26 (NSIS + portable) · Vitest · Playwright (E2E).
Настройки — JSON в профиле пользователя; аккаунты — зашифрованный `safeStorage`.

## Структура

```
config/                     встроенная конфигурация (сервер, моды, URL новостей/обновлений, Client ID)
build/                      иконка (svg/png/ico) и ресурсы установщика
src/
  shared/types.ts           общие типы main ⇄ renderer, контракт IPC
  main/                     процесс Electron
    index.ts                окно, трей, защищённый IPC, оркестрация запуска
    preload.ts              contextBridge API (window.echo)
    auth/                   Microsoft → Xbox → XSTS → Minecraft, хранилище аккаунтов
    launcher/               движок: rules, version (аргументы/библиотеки), java, neoforge (установщик), mods (Modrinth), engine, gameLog
    updater/                собственный апдейтер (latest.json, SHA-256)
    services/               http (загрузки с проверкой), security (белый список URL), settings, content (новости/инстансы), serverStatus (SLP)
  renderer/                 интерфейс (React)
    components/ pages/ services/ styles/ i18n/ assets/
tests/                      модульные (vitest), integration/, e2e/
chat-server/                сервер чата игроков (Node.js + ws)
scripts/                    сборка main, dev, иконки, кросс-сборка Windows, манифест обновлений
docs/                       документация и примеры удалённых JSON
release/                    готовые exe (после сборки)
```

## Безопасность

- `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, строгий CSP; renderer не имеет доступа к Node.js и токенам.
- IPC: только белый список каналов, проверка отправителя, валидация всех аргументов в main.
- Сеть: только HTTPS и только доверенные хосты (Mojang, Microsoft, NeoForge, Fabric, Modrinth + явно настроенные), проверка хоста после редиректа.
- Каждый загружаемый файл сверяется по размеру и хешу; запись через `.part` + атомарное переименование; пути из удалённых манифестов проверяются на выход за пределы папки.
- Игра и Java запускаются через `spawn` с массивом аргументов (`shell: false`); пользовательские JVM-аргументы — только флаги.
- Новости и удалённые конфиги — данные, а не код: строгая валидация, HTML не рендерится, ссылки — только `http(s)` во внешнем браузере.
- Навигация окна и новые окна заблокированы, все запросы разрешений (камера, микрофон, уведомления) отклоняются.

## Документация

- [docs/AUTH_SETUP.md](docs/AUTH_SETUP.md) — регистрация приложения Azure и вход Microsoft
- [docs/CONFIGURATION.md](docs/CONFIGURATION.md) — конфигурация, удалённые новости и инстансы, где лежат данные
- [docs/CHAT.md](docs/CHAT.md) — чат игроков: запуск сервера, шифрование, модерация
- [docs/UPDATES.md](docs/UPDATES.md) — выпуск обновлений (GitHub Releases / свой сервер)
- [docs/BUILD_WINDOWS.md](docs/BUILD_WINDOWS.md) — сборка exe, подпись кода
- [docs/DISTRIBUTION.md](docs/DISTRIBUTION.md) — как передать лаунчер игрокам (+ текст инструкции для игроков)
- [docs/TESTING.md](docs/TESTING.md) — что и как протестировано

Minecraft — товарный знак Mojang AB. Проект не связан с Mojang и Microsoft.
