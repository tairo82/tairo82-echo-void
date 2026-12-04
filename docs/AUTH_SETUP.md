# Настройка входа через Microsoft

Лаунчер использует **только официальную** цепочку авторизации:

```
Microsoft OAuth 2.0 (код + PKCE)  →  Xbox Live (user.auth.xboxlive.com)
→  XSTS (xsts.auth.xboxlive.com)  →  Minecraft Services (api.minecraftservices.com)
→  проверка лицензии (/entitlements/mcstore) и профиля (/minecraft/profile)
```

Пароль игрок вводит на странице Microsoft (`login.microsoftonline.com`) в отдельном изолированном окне.
Лаунчер получает только одноразовый код авторизации; пароль ему никогда не передаётся.

## Что нужно сделать один раз (администратору проекта)

Mojang разрешает доступ к Minecraft API только **одобренным** приложениям Azure. Без собственного
одобренного Client ID вход работать не будет — это требование Microsoft/Mojang, а не ограничение лаунчера.

1. Войдите на <https://portal.azure.com> → **Microsoft Entra ID → App registrations → New registration**.
   - Name: `Echo of the Void Launcher`
   - Supported account types: **Personal Microsoft accounts only**
   - Redirect URI: платформа **Public client/native (mobile & desktop)**,
     значение `https://login.microsoftonline.com/common/oauth2/nativeclient`
2. В **Authentication** включите **Allow public client flows = Yes**.
3. Скопируйте **Application (client) ID** (формат `xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx`).
4. Подайте заявку на доступ к Minecraft API: <https://aka.ms/mce-reviewappid>
   (форма Mojang «Minecraft Java Edition — App ID review»). Обычно рассмотрение занимает от нескольких дней до недель.
   До одобрения шаг `login_with_xbox` возвращает 403, и лаунчер покажет понятное сообщение об этом.
5. Впишите Client ID в `config/launcher.config.json`:

```json
"microsoft": {
  "clientId": "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx",
  "redirectUri": "https://login.microsoftonline.com/common/oauth2/nativeclient"
}
```

6. Пересоберите лаунчер (`npm run dist:win`). Client ID — публичный идентификатор, не секрет.

## Хранение токенов

- Токены (refresh token Microsoft, access token Minecraft) шифруются через Electron `safeStorage`,
  на Windows это **DPAPI** — расшифровать файл может только тот же пользователь Windows на том же ПК.
- Файл: `%APPDATA%\Echo of the Void Launcher\accounts.dat` (портативная версия — `EchoOfTheVoid-Data\accounts.dat` рядом с exe).
- Если защищённое хранилище ОС недоступно, лаунчер **отказывается** сохранять токены (никогда не пишет их открытым текстом).
- Токены не передаются в окно интерфейса (renderer) — там доступны только никнейм, UUID и ссылка на скин.
- В журнале запуска access token заменяется на `<token>`.

## Поведение

- Несколько аккаунтов, выбор активного, выход (удаление токенов).
- Токен Minecraft обновляется автоматически перед запуском, если до истечения < 10 минут.
- Аккаунт без лицензии Minecraft: Java Edition не добавляется (сообщение «нет лицензии»).
- Аккаунт с лицензией, но без созданного профиля — сообщение с инструкцией создать ник в официальном лаунчере.
- Ошибки Xbox (нет профиля Xbox, детский аккаунт, регион) расшифрованы по кодам XErr.
