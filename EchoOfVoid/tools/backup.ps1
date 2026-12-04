# Резервная копия мира, конфигураций и списка модов.
# Защита от повреждения: save-off + save-all flush на время копирования, архив пишется в .partial,
# проверяется и только потом переименовывается; рядом кладётся .sha256. Старые копии НЕ удаляются.
param([string]$Reason = 'manual')
. "$PSScriptRoot\common.ps1"

Write-Title 'Эхо Пустоты — резервная копия'
$Reason = ($Reason -replace '[^A-Za-z0-9-]', '')
if (-not $Reason) { $Reason = 'manual' }
if (-not (Test-Path $BackupDir)) { New-Item -ItemType Directory -Path $BackupDir -Force | Out-Null }

if (Test-BackupLock) { Write-Err 'Уже выполняется другое резервное копирование.'; exit 1 }
try {
    $fs = [IO.File]::Open($BackupLock, [IO.FileMode]::CreateNew, [IO.FileAccess]::Write)
    $b = [Text.Encoding]::ASCII.GetBytes([string]$PID); $fs.Write($b, 0, $b.Length); $fs.Close()
} catch { Write-Err 'Не удалось создать блокировку резервного копирования.'; exit 1 }

$ts       = Get-Date -Format 'yyyy-MM-dd_HH-mm-ss'
$name     = "EchoOfVoid_${ts}_$Reason"
$staging  = Join-Path $BackupDir ".staging-$ts"
$zip      = Join-Path $BackupDir "$name.zip"
$partial  = "$zip.partial"
$level    = Get-LevelName
$world    = Join-Path $ServerDir $level
$ok       = $false

try {
    if (-not (Test-Path $world)) { throw "Мир не найден: $world (сервер ещё ни разу не запускался?)" }
    $worldSize = Get-FolderSize $world
    $free = Get-FreeSpace $BackupDir
    if ($free -lt ($worldSize * 2.5 + 200MB)) {
        throw ("Мало места на диске: свободно {0}, нужно примерно {1}." -f (Format-Size $free), (Format-Size ($worldSize * 2.5 + 200MB)))
    }
    New-Item -ItemType Directory -Path $staging -Force | Out-Null
    $dst = Join-Path $staging 'server'

    # --- 1. Мир (с приостановкой автосохранения, если сервер работает) ---
    $running = Test-ServerRunning
    $saveOff = $false
    try {
        if ($running) {
            Write-Info 'Сервер работает: отключаю автосохранение и сбрасываю мир на диск…'
            try {
                $r = Invoke-Rcon @('say §7Создаётся резервная копия мира…', 'save-off', 'save-all flush') 120000
            } catch {
                throw "Нет связи с сервером по RCON ($($_.Exception.Message)). Копировать работающий мир без save-off небезопасно — бэкап отменён."
            }
            $saveOff = $true
            if (($r -join ' ') -notmatch 'Saved the game') { Write-Warn "Неожиданный ответ сервера: $($r -join ' | ')" }
        }
        Write-Info "Копирую мир «$level» ($(Format-Size $worldSize))…"
        & robocopy.exe $world (Join-Path $dst $level) /E /XF session.lock /R:3 /W:2 /XJ /NFL /NDL /NJH /NJS /NP | Out-Null
        if ($LASTEXITCODE -ge 8) { throw "robocopy завершился с ошибкой $LASTEXITCODE при копировании мира." }
    } finally {
        if ($saveOff) {
            try { [void](Invoke-Rcon @('save-on', 'say §7Резервная копия мира создана.')); Write-Ok 'Автосохранение снова включено.' }
            catch { Write-Err "НЕ удалось включить автосохранение! Введите в консоли сервера: save-on  ($($_.Exception.Message))" }
        }
    }

    # --- 2. Конфигурации и списки игроков ---
    foreach ($dir in @('config', 'defaultconfigs')) {
        $src = Join-Path $ServerDir $dir
        if (Test-Path $src) {
            & robocopy.exe $src (Join-Path $dst $dir) /E /R:3 /W:2 /XJ /NFL /NDL /NJH /NJS /NP | Out-Null
            if ($LASTEXITCODE -ge 8) { throw "Ошибка копирования $dir" }
        }
    }
    foreach ($f in @('server.properties', 'user_jvm_args.txt', 'ops.json', 'whitelist.json', 'banned-players.json', 'banned-ips.json', 'usercache.json', 'eula.txt')) {
        $src = Join-Path $ServerDir $f
        if (Test-Path $src) { Copy-Item $src (Join-Path $dst $f) -Force }
    }
    if (Test-Path $SettingsFile) {
        New-Item -ItemType Directory -Path (Join-Path $staging 'scripts') -Force | Out-Null
        Copy-Item $SettingsFile (Join-Path $staging 'scripts\settings.ini') -Force
    }

    # --- 3. Моды: список с контрольными суммами (и сами файлы, если включено) ---
    $s = Get-Settings
    $modsDir = Join-Path $ServerDir 'mods'
    $mods = @(Get-ChildItem $modsDir -Filter '*.jar' -File -ErrorAction SilentlyContinue | Sort-Object Name)
    $modLines = @("# Список модов сервера на $ts", "# имя файла | размер (байт) | SHA-256")
    foreach ($m in $mods) { $modLines += ('{0} | {1} | {2}' -f $m.Name, $m.Length, (Get-FileHash $m.FullName -Algorithm SHA256).Hash) }
    if ($mods.Count -eq 0) { $modLines += '(модов нет)' }
    Write-TextLines (Join-Path $staging 'mods-list.txt') $modLines
    if ((Test-True $s['BACKUP_INCLUDE_MODS']) -and $mods.Count -gt 0) {
        & robocopy.exe $modsDir (Join-Path $dst 'mods') /E /R:3 /W:2 /XJ /NFL /NDL /NJH /NJS /NP | Out-Null
        if ($LASTEXITCODE -ge 8) { throw 'Ошибка копирования модов' }
    }

    $fileCount = @(Get-ChildItem $staging -Recurse -File -Force).Count
    $manifest = @(
        'Эхо Пустоты — резервная копия',
        "Дата: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')",
        "Причина: $Reason",
        "Minecraft: 1.21.1",
        "NeoForge: $($s['NEOFORGE_VERSION'])",
        "Мир: $level",
        "Сервер работал во время копирования: $running",
        "Модов: $($mods.Count) (файлы модов в архиве: $(Test-True $s['BACKUP_INCLUDE_MODS']))",
        "Файлов (без манифеста): $fileCount")
    Write-TextLines (Join-Path $staging 'manifest.txt') $manifest
    $fileCount++

    # --- 4. Архив и проверка ---
    Write-Info 'Упаковываю архив…'
    Add-Type -AssemblyName System.IO.Compression
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    if (Test-Path $partial) { Remove-Item $partial -Force }
    [IO.Compression.ZipFile]::CreateFromDirectory($staging, $partial, [IO.Compression.CompressionLevel]::Optimal, $false)

    $srcBytes = (Get-ChildItem $staging -Recurse -File -Force | Measure-Object Length -Sum).Sum
    $za = [IO.Compression.ZipFile]::OpenRead($partial)
    try {
        $entries = @($za.Entries | Where-Object { $_.Name -ne '' })
        $zipBytes = ($entries | Measure-Object Length -Sum).Sum
        if ($entries.Count -ne $fileCount -or $zipBytes -ne $srcBytes) {
            throw "Проверка архива не пройдена: файлов $($entries.Count)/$fileCount, байт $zipBytes/$srcBytes."
        }
        if (-not ($entries | Where-Object { $_.FullName -replace '\\', '/' -eq "server/$level/level.dat" })) { throw 'В архиве нет level.dat — архив отклонён.' }
    } finally { $za.Dispose() }

    Move-Item $partial $zip
    $hash = (Get-FileHash $zip -Algorithm SHA256).Hash.ToLowerInvariant()
    [IO.File]::WriteAllText("$zip.sha256", "$hash *$name.zip`r`n", $Utf8NoBom)
    $ok = $true
    Write-Ok ("Резервная копия создана и проверена: backups\{0}.zip ({1}, файлов: {2})" -f $name, (Format-Size (Get-Item $zip).Length), $fileCount)
    Write-ActionLog "BACKUP: создан $name.zip ($fileCount файлов, sha256 $hash)"
} catch {
    Write-Err $_.Exception.Message
    Write-ActionLog "BACKUP: ОШИБКА — $($_.Exception.Message)"
    if (Test-Path $partial) { Remove-Item $partial -Force -ErrorAction SilentlyContinue }
} finally {
    if (Test-Path $staging) { Remove-Item $staging -Recurse -Force -ErrorAction SilentlyContinue }
    Remove-Item $BackupLock -Force -ErrorAction SilentlyContinue
}

$all = @(Get-ChildItem $BackupDir -Filter 'EchoOfVoid_*.zip' -File -ErrorAction SilentlyContinue)
$total = ($all | Measure-Object Length -Sum).Sum
Write-Info ("Всего резервных копий: {0}, занимают {1}. Старые копии не удаляются автоматически." -f $all.Count, (Format-Size ([double]$total)))
if ($total -gt 20GB) { Write-Warn 'Копии занимают больше 20 ГБ — удалите или перенесите старые вручную, когда сочтёте нужным.' }
if ($ok) { exit 0 } else { exit 1 }
