# Запуск сервера «Эхо Пустоты» в текущем окне. Команды сервера можно вводить прямо в это окно.
. "$PSScriptRoot\common.ps1"

Write-Title 'Эхо Пустоты — запуск сервера'
$s = Get-Settings

# --- Проверки перед запуском ---
$version = $s['NEOFORGE_VERSION']
if (-not (Test-Path (Get-NeoForgeArgsFile $version))) {
    $installed = Get-InstalledNeoForge
    if ($installed.Count -gt 0) {
        Write-Err "NeoForge $version (из settings.ini) не установлен. Установлены: $($installed -join ', ')."
        Write-Host 'Исправьте NEOFORGE_VERSION в scripts\settings.ini или запустите UPDATE.bat.'
    } else {
        Write-Err 'NeoForge не установлен. Сначала запустите scripts\INSTALL.bat.'
    }
    exit 1
}
Write-Ok "NeoForge $version"

$java = Find-Java
if (-not $java) { Write-Err 'Java 21 x64 не найдена. Запустите scripts\INSTALL.bat.'; exit 1 }

& "$PSScriptRoot\eula.ps1"
if ($LASTEXITCODE -ne 0) { exit 1 }

if (Test-ServerRunning) {
    $p = (Get-ServerProcess)[0]
    Write-Err "Сервер уже запущен (PID $($p.ProcessId)). Повторный запуск повредил бы мир."
    exit 1
}
$port = Get-ServerPort
if (Test-PortListening $port) {
    Write-Err "Порт $port уже занят другой программой. Закройте её или смените server-port в server.properties."
    exit 1
}
Wait-BackupLock
Initialize-Rcon
if (-not ($s['RAM_MAX'] -match '^\d+[MG]$') -or -not ($s['RAM_MIN'] -match '^\d+[MG]$')) {
    Write-Err 'RAM_MAX / RAM_MIN в scripts\settings.ini должны быть вида 4G или 4096M.'; exit 1
}
$free = Get-FreeSpace $ServerDir
if ($free -lt 2GB) { Write-Warn "На диске осталось $(Format-Size $free). Мир может не сохраниться!" }

$jvm = @("-Xms$($s['RAM_MIN'])", "-Xmx$($s['RAM_MAX'])", $JvmMarker, '-Dfile.encoding=UTF-8', '-Dstdout.encoding=UTF-8', '-Dstderr.encoding=UTF-8')
if ($s['EXTRA_JVM_ARGS']) { $jvm += ($s['EXTRA_JVM_ARGS'] -split '\s+' | Where-Object { $_ }) }
$jvm += @('@user_jvm_args.txt', "@libraries/net/neoforged/neoforge/$version/win_args.txt", 'nogui')

Write-Info "Память: Xms=$($s['RAM_MIN']) Xmx=$($s['RAM_MAX']) · порт $port · Java $($java.Version)"

# --- Автоматические резервные копии ---
if (Test-Path $StopFlag) { Remove-Item $StopFlag -Force }
$autoMin = 0; [void][int]::TryParse($s['AUTO_BACKUP_MINUTES'], [ref]$autoMin)
if ($autoMin -gt 0) {
    Start-Process powershell.exe -WindowStyle Minimized -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$PSScriptRoot\autobackup.ps1`"") | Out-Null
    Write-Info "Автобэкап каждые $autoMin мин. (свернутое окно «autobackup»)."
}

$restarts = @()
while ($true) {
    Write-ActionLog "START: запуск сервера (NeoForge $version, Xmx $($s['RAM_MAX']))"
    Write-Host ''
    Write-Host 'Сервер запускается. Команды вводите здесь (например: list, op <ник>, stop).' -ForegroundColor White
    Write-Host 'Чтобы выключить корректно — введите stop или запустите scripts\STOP.bat.' -ForegroundColor White
    Write-Host ''
    $started = Get-Date
    Push-Location $ServerDir
    [Environment]::CurrentDirectory = $ServerDir
    try {
        & $java.Path @jvm
        $code = $LASTEXITCODE
    } finally { Pop-Location; [Environment]::CurrentDirectory = $Root }

    $uptime = (Get-Date) - $started
    Write-ActionLog ("START: сервер завершил работу, код {0}, время работы {1:hh\:mm\:ss}" -f $code, $uptime)
    $crash = Get-ChildItem (Join-Path $ServerDir 'crash-reports') -Filter '*.txt' -ErrorAction SilentlyContinue |
        Where-Object { $_.LastWriteTime -ge $started } | Sort-Object LastWriteTime -Descending | Select-Object -First 1

    if ($code -eq 0 -and -not $crash) {
        Write-Ok 'Сервер остановлен корректно, мир сохранён.'
        if (Test-True $s['BACKUP_ON_STOP']) { & "$PSScriptRoot\backup.ps1" -Reason 'stop' }
        break
    }

    Write-Err "Сервер завершился аварийно (код $code)."
    if ($crash) { Write-Err "Отчёт о падении: $($crash.FullName)" }
    Write-Host 'Последние ошибки из logs\latest.log:'
    $latest = Join-Path $ServerDir 'logs\latest.log'
    if (Test-Path $latest) { Select-String -Path $latest -Pattern 'ERROR|FATAL|Exception' | Select-Object -Last 10 | ForEach-Object { Write-Host "  $($_.Line)" -ForegroundColor DarkYellow } }
    Write-Host 'Подсказки по ошибкам — README.md, раздел «Устранение ошибок».'

    if (-not (Test-True $s['AUTO_RESTART']) -or (Test-Path $StopFlag)) { break }
    $restarts = @($restarts | Where-Object { $_ -gt (Get-Date).AddMinutes(-15) }) + (Get-Date)
    if ($restarts.Count -gt 3) { Write-Err 'Больше 3 падений за 15 минут — авто-перезапуск отключён, нужна ручная проверка.'; break }
    Write-Warn 'AUTO_RESTART=true: перезапуск через 15 секунд (Ctrl+C — отменить)…'
    Start-Sleep -Seconds 15
}
if (Test-Path $StopFlag) { Remove-Item $StopFlag -Force }
exit 0
