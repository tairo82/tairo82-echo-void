# Корректная остановка: предупреждение игроков, сохранение мира и команда stop через RCON.
# Процесс никогда не «убивается» принудительно — это могло бы повредить мир.
param([int]$WarnSeconds = -1, [string]$Reason = 'Плановое выключение', [int]$TimeoutSeconds = 180)
. "$PSScriptRoot\common.ps1"

Write-Title 'Эхо Пустоты — остановка сервера'
$procs = @(Get-ServerProcess)
if ($procs.Count -eq 0) { Write-Info 'Сервер не запущен.'; exit 0 }
$s = Get-Settings
if ($WarnSeconds -lt 0) { $WarnSeconds = 10; [void][int]::TryParse($s['STOP_WARNING_SECONDS'], [ref]$WarnSeconds) }

New-Item -ItemType File -Path $StopFlag -Force | Out-Null
try {
    if ($WarnSeconds -gt 0) {
        [void](Invoke-Rcon @("say §c$Reason через $WarnSeconds сек. Мир будет сохранён."))
        Write-Info "Игроки предупреждены, ожидание $WarnSeconds сек…"
        Start-Sleep -Seconds $WarnSeconds
    }
    $r = Invoke-Rcon @('save-all flush', 'stop')
    Write-Info ($r -join ' | ').Trim()
} catch {
    Remove-Item $StopFlag -Force -ErrorAction SilentlyContinue
    Write-Err "Не удалось отправить команду через RCON: $($_.Exception.Message)"
    Write-Host 'Остановите сервер вручную: введите  stop  в окне сервера и дождитесь закрытия.'
    exit 1
}
Write-ActionLog "STOP: отправлена команда stop ($Reason)"

$ids = $procs | ForEach-Object { [int]$_.ProcessId }
$deadline = (Get-Date).AddSeconds($TimeoutSeconds)
while ((Get-Date) -lt $deadline) {
    $alive = @($ids | Where-Object { Get-Process -Id $_ -ErrorAction SilentlyContinue })
    if ($alive.Count -eq 0) { Write-Ok 'Сервер остановлен, мир сохранён.'; Write-ActionLog 'STOP: сервер остановлен'; exit 0 }
    Start-Sleep -Seconds 2
}
Write-Warn "Сервер не завершился за $TimeoutSeconds сек. Принудительно процесс НЕ завершаю."
Write-Host 'Проверьте окно сервера: возможно, он ещё сохраняет мир. При зависании смотрите logs\latest.log.'
exit 1
