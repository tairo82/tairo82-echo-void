# Установка NeoForge Dedicated Server для «Эхо Пустоты».
# Ничего не меняет в системных настройках Windows; установка Java — только после вашего «Да».
param([string]$Version = '')
. "$PSScriptRoot\common.ps1"

Write-Title 'Эхо Пустоты — установка сервера'
Write-ActionLog 'INSTALL: запуск установки'

# 1. Операционная система
Write-Info 'Шаг 1/9. Проверка операционной системы'
$os = $null
try { $os = Get-CimInstance Win32_OperatingSystem } catch { }
if ($os) { Write-Ok "$($os.Caption) (сборка $($os.BuildNumber)), $($os.OSArchitecture)" }
if (-not [Environment]::Is64BitOperatingSystem) {
    Write-Err 'Нужна 64-битная Windows: 32-битная Java не может выделить серверу больше ~1.5 ГБ.'
    exit 1
}
if ([Environment]::OSVersion.Version.Major -lt 10) { Write-Warn 'Рекомендуется Windows 10 или 11.' }

# 2. Характеристики ПК и RAM
Write-Info 'Шаг 2/9. Характеристики ПК'
& "$PSScriptRoot\check-pc.ps1" -NoJava
$total = Get-TotalRamGB
$rec = Get-RamRecommendation $total
$s = Get-Settings
Write-Host ''
Write-Host ("Рекомендуемая память сервера: Xmx={0}, Xms={1} — {2}" -f $rec.Max, $rec.Min, $rec.Note) -ForegroundColor White
Write-Host ("Сейчас в scripts\settings.ini: RAM_MAX={0}, RAM_MIN={1}" -f $s['RAM_MAX'], $s['RAM_MIN'])
if ($s['RAM_MAX'] -ne $rec.Max -or $s['RAM_MIN'] -ne $rec.Min) {
    if (Confirm-Action 'Применить рекомендованные значения? (Да/Нет)') {
        Set-Setting 'RAM_MAX' $rec.Max; Set-Setting 'RAM_MIN' $rec.Min
        Write-Ok 'RAM сохранена в scripts\settings.ini (можно поменять в любой момент).'
        Write-ActionLog "INSTALL: RAM_MAX=$($rec.Max) RAM_MIN=$($rec.Min)"
    }
}

# 3-4. Java 21 x64
Write-Info 'Шаг 3/9. Проверка Java 21 (x64)'
$java = Find-Java
if (-not $java) {
    Write-Warn 'Java 21 x64 не найдена.'
    Write-Host 'Безопасные официальные варианты:'
    Write-Host '  1) Microsoft Build of OpenJDK 21: https://learn.microsoft.com/java/openjdk/download'
    Write-Host '  2) Eclipse Temurin 21 (Adoptium): https://adoptium.net/temurin/releases/?version=21'
    $winget = Get-Command winget.exe -ErrorAction SilentlyContinue
    if ($winget) {
        Write-Host ''
        Write-Host 'Можно установить автоматически командой: winget install --id Microsoft.OpenJDK.21 -e'
        Write-Host '(winget — официальный менеджер пакетов Windows; потребуется подтверждение UAC)'
        if (Confirm-Action 'Установить Microsoft OpenJDK 21 через winget? (Да/Нет)') {
            Write-ActionLog 'INSTALL: установка Java через winget'
            & winget install --id Microsoft.OpenJDK.21 -e --accept-package-agreements --accept-source-agreements
            $java = Find-Java
        }
    }
    if (-not $java) {
        Write-Err 'Установите JDK 21 x64 по ссылке выше и запустите INSTALL.bat снова.'
        Write-Host 'Если Java установлена в нестандартную папку — укажите путь в scripts\settings.ini (JAVA_EXE=...).'
        exit 1
    }
}
Set-Setting 'JAVA_EXE' $java.Path

# 5. Версия NeoForge
Write-Info 'Шаг 4/9. Выбор версии NeoForge для Minecraft 1.21.1'
$s = Get-Settings
if (-not $Version) { $Version = $s['NEOFORGE_VERSION'] }
if ($Version -notmatch '^21\.1\.\d+$') { Write-Err "Версия $Version не относится к Minecraft 1.21.1 (нужна 21.1.x)."; exit 1 }
Write-Ok "NeoForge $Version (Minecraft 1.21.1)"

# 6. Структура папок
Write-Info 'Шаг 5/9. Структура папок'
foreach ($d in @('server', 'server\mods', 'server\config', 'server\defaultconfigs', 'server\logs', 'server\backups', 'backups', 'tools\downloads')) {
    $p = Join-Path $Root $d
    if (-not (Test-Path $p)) { New-Item -ItemType Directory -Path $p -Force | Out-Null; Write-Ok "создана папка $d" }
}

# 7. Загрузка и установка NeoForge
Write-Info 'Шаг 6/9. Загрузка официального установщика NeoForge (maven.neoforged.net)'
if (Test-Path (Get-NeoForgeArgsFile $Version)) {
    Write-Ok "NeoForge $Version уже установлен в server\libraries — пропускаю установку."
} else {
    Assert-ServerStopped 'установка NeoForge'
    & "$PSScriptRoot\neoforge-install.ps1" -Version $Version
    if ($LASTEXITCODE -ne 0) { Write-Err 'Установка NeoForge не удалась (подробности выше).'; exit 1 }
}
Set-Setting 'NEOFORGE_VERSION' $Version

# Моды сервера (те же версии, что ставит лаунчер игрокам)
Write-Info 'Шаг 7/9. Моды сервера: Simple Voice Chat и Emotecraft (Modrinth, проверка SHA-512)'
& "$PSScriptRoot\server-mods.ps1"
if ($LASTEXITCODE -ne 0) { Write-Warn 'Моды не установлены — повторите позже: scripts\MODS.bat. Без них игроки из лаунчера не подключатся.' }

# 8. RCON (нужен для корректной остановки и бэкапов)
Write-Info 'Шаг 8/9. Настройка RCON (только для скриптов управления)'
Initialize-Rcon

# 9. EULA
Write-Info 'Шаг 9/9. Лицензионное соглашение Minecraft (EULA)'
& "$PSScriptRoot\eula.ps1"

Write-Title 'Установка завершена'
Write-Host 'Запуск сервера:        scripts\START.bat'
Write-Host 'Назначить себя OP:     scripts\ADMIN.bat (когда сервер запущен)'
Write-Host 'Документация:          README.md'
Write-ActionLog "INSTALL: завершено, NeoForge $Version, Java $($java.Version)"
exit 0
