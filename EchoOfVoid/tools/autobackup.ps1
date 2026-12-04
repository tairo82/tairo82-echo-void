# Фоновые резервные копии, пока работает сервер. Запускается из START автоматически
# (свернутое окно) и завершается сам после остановки сервера. Старые копии НЕ удаляет.
. "$PSScriptRoot\common.ps1"
$Host.UI.RawUI.WindowTitle = 'Эхо Пустоты — autobackup'
$s = Get-Settings
$minutes = 0; [void][int]::TryParse($s['AUTO_BACKUP_MINUTES'], [ref]$minutes)
if ($minutes -le 0) { exit 0 }

# Ждём, пока сервер поднимется (до 15 минут)
for ($i = 0; $i -lt 90 -and -not (Test-ServerRunning); $i++) { Start-Sleep -Seconds 10 }
Write-Host "Автобэкап каждые $minutes мин. Окно закроется само после остановки сервера."
$next = (Get-Date).AddMinutes($minutes)
while (Test-ServerRunning) {
    if ((Get-Date) -ge $next) {
        & "$PSScriptRoot\backup.ps1" -Reason 'auto'
        $next = (Get-Date).AddMinutes($minutes)
    }
    Start-Sleep -Seconds 30
}
exit 0
