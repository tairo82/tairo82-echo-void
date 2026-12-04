# Консоль управления: команды серверу через RCON из любого окна. Все команды записываются в журнал действий.
. "$PSScriptRoot\common.ps1"

Write-Title 'Эхо Пустоты — консоль управления (RCON)'
if (-not (Test-ServerRunning)) { Write-Err 'Сервер не запущен.'; exit 1 }
try { [void](Invoke-Rcon @('list') 5000); Write-Ok 'Подключено.' } catch { Write-Err $_.Exception.Message; exit 1 }
Write-Host 'Вводите команды без «/» (например: list, say Привет, op Ник, neoforge tps). exit — выход.'
while ($true) {
    $cmd = Read-Host 'echo>'
    if ($null -eq $cmd) { break }
    $cmd = $cmd.Trim().TrimStart('/')
    if ($cmd -eq '') { continue }
    if ($cmd -in @('exit', 'quit', 'выход')) { break }
    if ($cmd -match '^stop\b') {
        if (-not (Confirm-Action 'Выключить сервер? Лучше используйте STOP.bat (предупредит игроков). (Да/Нет)')) { continue }
    }
    try {
        $r = Invoke-Rcon @($cmd)
        Write-ActionLog "CONSOLE: $cmd"
        $out = ($r -join "`n").Trim()
        if ($out) { Write-Host $out } else { Write-Host '(выполнено)' -ForegroundColor DarkGray }
    } catch { Write-Err $_.Exception.Message; if (-not (Test-ServerRunning)) { break } }
}
exit 0
