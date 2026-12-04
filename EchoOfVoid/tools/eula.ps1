# Показывает EULA Minecraft и записывает eula=true только после явного согласия пользователя.
. "$PSScriptRoot\common.ps1"

$eula = Join-Path $ServerDir 'eula.txt'
if ((Test-Path $eula) -and ((Get-Content $eula -Raw) -match '(?m)^eula=true\s*$')) {
    Write-Ok 'EULA уже принята (server\eula.txt).'
    exit 0
}
Write-Host ''
Write-Host 'Для запуска сервера Minecraft нужно принять лицензионное соглашение Mojang (EULA):' -ForegroundColor White
Write-Host '    https://aka.ms/MinecraftEULA' -ForegroundColor Cyan
Write-Host 'Прочитайте его. Принимая EULA, вы соглашаетесь с условиями Mojang/Microsoft.'
if (Confirm-Action 'Вы прочитали EULA и принимаете её? (Да/Нет)') {
    $lines = @(
        '#By changing the setting below to TRUE you are indicating your agreement to our EULA (https://aka.ms/MinecraftEULA).',
        ('#Accepted by ' + $env:USERNAME + ' on ' + (Get-Date -Format 'yyyy-MM-dd HH:mm:ss')),
        'eula=true')
    Write-TextLines $eula $lines
    Write-Ok 'EULA принята.'
    Write-ActionLog 'EULA принята пользователем'
    exit 0
}
Write-Warn 'EULA не принята. Сервер не запустится, пока вы её не примете (повторно: scripts\INSTALL.bat или START.bat).'
exit 3
