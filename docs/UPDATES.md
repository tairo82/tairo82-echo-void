# Система обновлений лаунчера

Собственная система (`src/main/updater/updater.ts`), без electron-updater:

1. **Проверка** — при старте (если включено) и по кнопке «Проверить сейчас»: скачивается `latest.json`.
2. **Загрузка** — файл для текущего варианта (установщик или портативная версия) скачивается в
   `userData\updates\` с проверкой **размера и SHA-256** во время загрузки.
3. **Установка** — перед запуском SHA-256 проверяется ещё раз (защита от подмены файла на диске), затем:
   - установщик запускается как `EchoOfTheVoid-Setup.exe /S --updated --force-run` (тихая установка поверх,
     настройки сохраняются, лаунчер перезапускается автоматически);
   - портативная версия кладёт новый `EchoOfTheVoid-Portable-<версия>.exe` рядом со старым и запускает его
     (работающий exe не может перезаписать сам себя). Данные в `EchoOfTheVoid-Data` общие.
4. **История версий** — список версий и изменений из манифеста отображается в настройках.

Загрузка разрешена только с хостов из `trustedHosts` и хоста манифеста, только по HTTPS.

## Формат `latest.json`

```json
{
  "latest": "1.0.1",
  "versions": [
    {
      "version": "1.0.1",
      "date": "2026-12-20T12:00:00Z",
      "notes": ["Исправлена ошибка запуска", "Новая анимация"],
      "files": {
        "setup":    { "url": "https://…/EchoOfTheVoid-Setup.exe",    "sha256": "…", "size": 114297508 },
        "portable": { "url": "https://…/EchoOfTheVoid-Portable.exe", "sha256": "…", "size": 103592189 }
      }
    }
  ]
}
```

Пример, сгенерированный из реальной сборки: [remote-examples/latest.example.json](remote-examples/latest.example.json).

## Выпуск новой версии через GitHub Releases

1. Увеличьте `version` в `package.json` (например, `1.0.1`).
2. Соберите: `npm run dist:win`.
3. Сгенерируйте манифест (контрольные суммы считаются автоматически):
   ```bash
   node scripts/make-update-manifest.mjs \
     --base-url https://github.com/OWNER/REPO/releases/download/v1.0.1 \
     --notes "Исправлена ошибка;Новая функция" \
     --previous https://github.com/OWNER/REPO/releases/latest/download/latest.json
   ```
4. Создайте релиз `v1.0.1` и загрузите в него `release/EchoOfTheVoid-Setup.exe`,
   `release/EchoOfTheVoid-Portable.exe` и `release/latest.json`.
5. В `config/launcher.config.json` (один раз, до первой раздачи):
   ```json
   "updates": { "manifestUrl": "https://github.com/OWNER/REPO/releases/latest/download/latest.json" }
   ```
   GitHub перенаправляет загрузки на `objects.githubusercontent.com` / `release-assets.githubusercontent.com` —
   они уже в `trustedHosts`.

## Свой сервер

Разместите `latest.json` и exe-файлы на любом HTTPS-хосте, укажите URL манифеста в `updates.manifestUrl`.
Если exe лежат на другом домене — добавьте его в `trustedHosts`.

> Установщик ставится в Program Files, поэтому Windows покажет запрос UAC при обновлении.
> Без подписи кода (см. BUILD_WINDOWS.md) SmartScreen может предупреждать о неизвестном издателе.
