# Перезапуск: корректная остановка (с предупреждением игроков) и запуск в новом окне.
param([int]$WarnSeconds = 30)
. "$PSScriptRoot\common.ps1"

Write-Title 'Эхо Пустоты — перезапуск'
if (Test-ServerRunning) {
    & "$PSScriptRoot\stop.ps1" -WarnSeconds $WarnSeconds -Reason 'Перезапуск сервера'
    if ($LASTEXITCODE -ne 0) { Write-Err 'Остановка не удалась — перезапуск отменён.'; exit 1 }
    # Ждём, пока окно START закончит бэкап после остановки (если BACKUP_ON_STOP=true)
    Start-Sleep -Seconds 5
    Wait-BackupLock
} else {
    Write-Info 'Сервер не был запущен — просто запускаю.'
}
Write-ActionLog 'RESTART: запуск сервера в новом окне'
Start-Process -FilePath (Join-Path $ScriptsDir 'START.bat') -WorkingDirectory $ScriptsDir | Out-Null
Write-Ok 'Сервер запускается в новом окне.'
exit 0
