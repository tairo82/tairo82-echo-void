# Сборка Windows EXE

## Требования

- Node.js 22 LTS (или новее), npm 10+
- Windows 10/11 x64 **или** Linux/macOS (кросс-сборка, см. ниже)
- Интернет (npm, загрузка Electron и NSIS с GitHub)

## Сборка

```bash
npm ci                 # установка зависимостей
npm test               # модульные тесты
npm run dist:win       # typecheck + сборка + установщик и портативная версия
```

Результат в `release/`:

| Файл | Что это |
|---|---|
| `EchoOfTheVoid-Setup.exe` | Установщик NSIS: Program Files, ярлыки на рабочем столе и в «Пуске», деинсталлятор, иконка проекта, русский/английский язык установщика |
| `EchoOfTheVoid-Portable.exe` | Портативная версия: один exe, данные хранятся в `EchoOfTheVoid-Data` рядом с ним |
| `win-unpacked/` | Распакованное приложение (для отладки, игрокам не нужно) |

## Кросс-сборка на Linux/macOS

`scripts/build-win.mjs` сам выбирает способ:

- иконка и метаданные exe записываются библиотекой `resedit` (чистый JS, Wine не нужен);
- деинсталлятор NSIS извлекается из промежуточного установщика встроенным в electron-builder
  `UninstallerReader` (тот же путь, что electron-builder использует на macOS) — **Wine не требуется**.
  Чтобы принудительно использовать Wine, задайте `ECHO_USE_WINE=1`.

На Windows скрипт просто вызывает electron-builder.

## Иконка

Исходник — `build/icon.svg`. Пересоздать `build/icon.png` и `build/icon.ico` (16–256 px):

```bash
NODE_PATH=$(npm root -g) node scripts/make-icons.mjs   # нужен глобально установленный playwright
```

## Подпись кода (рекомендуется)

Без подписи Windows SmartScreen показывает «Неизвестный издатель» → игрок нажимает
«Подробнее → Выполнить в любом случае». Чтобы убрать предупреждение, купите сертификат
подписи кода (OV/EV) и перед сборкой задайте:

```powershell
$env:CSC_LINK = "C:\path\certificate.pfx"
$env:CSC_KEY_PASSWORD = "пароль"
npm run dist:win
```

## Настройки установщика (`electron-builder.yml`)

- `perMachine: true` — установка в `C:\Program Files\Echo of the Void Launcher` (нужен UAC);
- `allowToChangeInstallationDirectory: true` — выбор папки в мастере установки;
- `createDesktopShortcut: always`, `createStartMenuShortcut: true`, ярлык «Эхо Пустоты»;
- `deleteAppDataOnUninstall: false` — настройки, аккаунты и игра сохраняются при обновлении и удалении;
- `publish: []` — метаданные electron-updater не создаются (используется собственный апдейтер).
