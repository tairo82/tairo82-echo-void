# Восстановление мира (и по желанию — конфигураций) из резервной копии.
# Текущий мир НЕ удаляется: он переносится в backups\world-before-restore-<дата>.
param([string]$Archive = '')
. "$PSScriptRoot\common.ps1"

Write-Title 'Эхо Пустоты — восстановление из резервной копии'
Assert-ServerStopped 'восстановление'
Wait-BackupLock

$list = @(Get-ChildItem $BackupDir -Filter 'EchoOfVoid_*.zip' -File -ErrorAction SilentlyContinue | Sort-Object Name -Descending)
if ($list.Count -eq 0) { Write-Err 'В папке backups нет резервных копий.'; exit 1 }

if (-not $Archive) {
    for ($i = 0; $i -lt $list.Count; $i++) {
        Write-Host ('  [{0,2}] {1}  ({2})' -f ($i + 1), $list[$i].Name, (Format-Size $list[$i].Length))
    }
    $n = 0
    if (-not [int]::TryParse((Read-Host 'Номер копии для восстановления (Enter — отмена)'), [ref]$n) -or $n -lt 1 -or $n -gt $list.Count) {
        Write-Info 'Отменено.'; exit 0
    }
    $zipItem = $list[$n - 1]
} else {
    $zipItem = Get-Item $Archive
}
$zip = $zipItem.FullName

# Проверка целостности
$shaFile = "$zip.sha256"
if (Test-Path $shaFile) {
    $expected = ((Get-Content $shaFile -Raw).Trim() -split '\s+')[0].ToLowerInvariant()
    $actual = (Get-FileHash $zip -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($expected -ne $actual) { Write-Err 'Контрольная сумма архива не совпадает — архив повреждён. Восстановление отменено.'; exit 1 }
    Write-Ok 'Контрольная сумма архива совпадает.'
} else { Write-Warn 'Нет файла .sha256 — целостность проверить нельзя.' }

$level = Get-LevelName
$ts = Get-Date -Format 'yyyy-MM-dd_HH-mm-ss'
$tmp = Join-Path $BackupDir ".restore-$ts"
Add-Type -AssemblyName System.IO.Compression.FileSystem
[IO.Compression.ZipFile]::ExtractToDirectory($zip, $tmp)
try {
    $srcWorld = Join-Path $tmp "server\$level"
    if (-not (Test-Path (Join-Path $srcWorld 'level.dat'))) {
        $found = Get-ChildItem (Join-Path $tmp 'server') -Directory | Where-Object { Test-Path (Join-Path $_.FullName 'level.dat') } | Select-Object -First 1
        if (-not $found) { throw 'В архиве не найден мир (level.dat).' }
        Write-Warn "В архиве мир называется «$($found.Name)», а в server.properties — «$level». Восстанавливаю как «$level»."
        $srcWorld = $found.FullName
    }
    Write-Host ''
    Get-Content (Join-Path $tmp 'manifest.txt') -Encoding UTF8 -ErrorAction SilentlyContinue | ForEach-Object { Write-Host "  $_" }
    Write-Host ''
    Write-Warn "Текущий мир server\$level будет ПЕРЕНЕСЁН в backups\world-before-restore-$ts (не удалён)."
    if (-not (Confirm-Action 'Для продолжения введите ВОССТАНОВИТЬ (или RESTORE)' 'ВОССТАНОВИТЬ' 'RESTORE')) { Write-Info 'Отменено.'; exit 0 }

    $world = Join-Path $ServerDir $level
    if (Test-Path $world) {
        Move-Item $world (Join-Path $BackupDir "world-before-restore-$ts")
        Write-Ok "Текущий мир сохранён в backups\world-before-restore-$ts"
    }
    Move-Item $srcWorld $world
    Write-Ok "Мир восстановлен из $($zipItem.Name)"
    Write-ActionLog "RESTORE: мир восстановлен из $($zipItem.Name); прежний мир -> backups\world-before-restore-$ts"

    if (Confirm-Action 'Восстановить также config, defaultconfigs, ops/whitelist/ban-листы? (Да/Нет)') {
        $cfgBackup = Join-Path $BackupDir "config-before-restore-$ts"
        New-Item -ItemType Directory -Path $cfgBackup -Force | Out-Null
        foreach ($item in @('config', 'defaultconfigs', 'ops.json', 'whitelist.json', 'banned-players.json', 'banned-ips.json')) {
            $src = Join-Path $tmp "server\$item"
            if (-not (Test-Path $src)) { continue }
            $cur = Join-Path $ServerDir $item
            if (Test-Path $cur) { Move-Item $cur (Join-Path $cfgBackup $item) }
            Move-Item $src $cur
        }
        Write-Ok "Конфигурации восстановлены (прежние — в backups\config-before-restore-$ts)."
        Write-Info 'server.properties не заменяется (в архиве есть копия: server\server.properties).'
        Write-ActionLog 'RESTORE: восстановлены конфигурации'
    }
} catch {
    Write-Err $_.Exception.Message
    exit 1
} finally {
    if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue }
}
Write-Ok 'Готово. Запустите сервер: scripts\START.bat'
exit 0
