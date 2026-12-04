# Состояние сервера: процесс, порт, игроки, TPS, память, диск, последние бэкапы и ошибки. Только чтение.
. "$PSScriptRoot\common.ps1"

Write-Title 'Эхо Пустоты — состояние сервера'
$s = Get-Settings
$port = Get-ServerPort
Write-Host ("NeoForge: {0} · Minecraft 1.21.1 · RAM: Xms {1} / Xmx {2}" -f $s['NEOFORGE_VERSION'], $s['RAM_MIN'], $s['RAM_MAX'])
$installed = Get-InstalledNeoForge
if ($installed -notcontains $s['NEOFORGE_VERSION']) { Write-Warn 'Указанная версия NeoForge не установлена (INSTALL.bat / UPDATE.bat).' }

$procs = @(Get-ServerProcess)
if ($procs.Count -gt 0) {
    $p = $procs[0]
    $gp = Get-Process -Id $p.ProcessId -ErrorAction SilentlyContinue
    $up = ''
    if ($gp) { $up = '{0:dd\.hh\:mm\:ss}' -f ((Get-Date) - $gp.StartTime) }
    Write-Ok ("Сервер ЗАПУЩЕН · PID {0} · работает {1} · память процесса {2}" -f $p.ProcessId, $up, (Format-Size $p.WorkingSetSize))
    if (Test-PortListening $port) { Write-Ok "Порт $port принимает подключения" } else { Write-Warn "Порт $port пока не слушается (сервер ещё загружается?)" }
    try {
        $r = Invoke-Rcon @('list', 'neoforge tps')
        Write-Host ''
        Write-Host ('Игроки: ' + ($r[0] -replace 'There are (\d+) of a max of (\d+) players online:', 'онлайн $1 из $2:')).Trim()
        Write-Host 'Производительность (20 TPS — норма):'
        ($r[1] -split "`n") | Where-Object { $_.Trim() } | ForEach-Object { Write-Host "  $_" }
    } catch { Write-Warn "RCON недоступен: $($_.Exception.Message)" }
} else {
    Write-Info 'Сервер ОСТАНОВЛЕН.'
    if (Test-PortListening $port) { Write-Warn "Порт $port занят другой программой — сервер не сможет запуститься." }
}

Write-Host ''
$world = Join-Path $ServerDir (Get-LevelName)
Write-Host ("Мир: {0}" -f $(if (Test-Path $world) { Format-Size (Get-FolderSize $world) } else { 'ещё не создан' }))
Write-Host ("Свободно на диске: {0}" -f (Format-Size (Get-FreeSpace $Root)))
$mods = @(Get-ChildItem (Join-Path $ServerDir 'mods') -Filter '*.jar' -ErrorAction SilentlyContinue)
Write-Host ("Модов: {0}" -f $mods.Count)

$last = Get-ChildItem $BackupDir -Filter 'EchoOfVoid_*.zip' -File -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1
if ($last) { Write-Host ("Последний бэкап: {0} ({1})" -f $last.Name, (Format-Size $last.Length)) } else { Write-Warn 'Резервных копий ещё нет (BACKUP.bat).' }

$latest = Join-Path $ServerDir 'logs\latest.log'
if (Test-Path $latest) {
    $errs = @(Select-String -Path $latest -Pattern '/(ERROR|FATAL)\]' -ErrorAction SilentlyContinue)
    Write-Host ("Ошибок в logs\latest.log: {0}" -f $errs.Count)
    $errs | Select-Object -Last 5 | ForEach-Object { Write-Host "  $($_.Line)" -ForegroundColor DarkYellow }
}
$crash = Get-ChildItem (Join-Path $ServerDir 'crash-reports') -Filter '*.txt' -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1
if ($crash) { Write-Warn ("Последний отчёт о падении: crash-reports\{0} ({1})" -f $crash.Name, $crash.LastWriteTime) }
exit 0
