# Администрирование: владелец (OP 4), модераторы (OP 2/3), whitelist, кик/бан, проверка прав.
# UUID игроков никогда не придумываются: при запущенном сервере их определяет сам сервер (команды op/whitelist),
# при остановленном — официальный API Mojang (api.mojang.com). Все действия пишутся в server\logs\echo-actions.log.
. "$PSScriptRoot\common.ps1"

$OpsFile = Join-Path $ServerDir 'ops.json'

function Read-Nick {
    $n = (Read-Host 'Ник игрока (Minecraft Java)').Trim()
    if ($n -notmatch '^[A-Za-z0-9_]{3,16}$') { Write-Err 'Ник: 3–16 символов, латиница, цифры и _'; return $null }
    return $n
}
function Get-Ops {
    if (-not (Test-Path $OpsFile)) { return @() }
    $raw = [IO.File]::ReadAllText($OpsFile, [Text.Encoding]::UTF8).Trim()
    if (-not $raw) { return @() }
    $parsed = ConvertFrom-Json -InputObject $raw   # без конвейера: в PS 5.1 он не разворачивает массив
    return @($parsed)
}
function Save-Ops($ops) {
    $items = @($ops | ForEach-Object { [ordered]@{ uuid = $_.uuid; name = $_.name; level = [int]$_.level; bypassesPlayerLimit = [bool]$_.bypassesPlayerLimit } })
    if ($items.Count -eq 0) { $json = '[]' } else { $json = ConvertTo-Json -InputObject $items -Depth 3 }
    if (Test-Path $OpsFile) { Copy-Item $OpsFile "$OpsFile.bak" -Force }
    [IO.File]::WriteAllText($OpsFile, $json, $Utf8NoBom)
}
function Resolve-MojangProfile([string]$Nick) {
    try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12 } catch { }
    try { $r = Invoke-RestMethod -Uri "https://api.mojang.com/users/profiles/minecraft/$Nick" -TimeoutSec 30 }
    catch { throw "Mojang API не ответил или игрок «$Nick» не найден: $($_.Exception.Message)" }
    if (-not $r -or -not $r.id) { throw "Игрок «$Nick» не найден в Mojang (проверьте ник; нужна лицензия Java Edition)." }
    $id = $r.id
    return @{ Name = $r.name; Uuid = ('{0}-{1}-{2}-{3}-{4}' -f $id.Substring(0, 8), $id.Substring(8, 4), $id.Substring(12, 4), $id.Substring(16, 4), $id.Substring(20)) }
}
function Set-OpLevel([string]$Nick, [int]$Level) {
    if (Test-ServerRunning) {
        if ($Level -ne 4) {
            Write-Warn 'Уровень модератора (2/3) записывается в ops.json, а сервер перезаписывает этот файл во время работы.'
            Write-Warn 'Остановите сервер (STOP.bat) и повторите — или выдайте полный OP (4) сейчас.'
            return
        }
        $r = Invoke-Rcon @("op $Nick")
        Write-Host ($r -join "`n")
        Write-ActionLog "ADMIN: op $Nick (уровень 4) через RCON: $($r -join ' ')"
        return
    }
    $prof = Resolve-MojangProfile $Nick
    $ops = @(Get-Ops | Where-Object { $_.uuid -ne $prof.Uuid })
    $ops += [pscustomobject]@{ uuid = $prof.Uuid; name = $prof.Name; level = $Level; bypassesPlayerLimit = ($Level -ge 3) }
    Save-Ops $ops
    Write-Ok "$($prof.Name) ($($prof.Uuid)) — OP уровня $Level. Вступит в силу при запуске сервера."
    Write-ActionLog "ADMIN: $($prof.Name) $($prof.Uuid) -> OP уровень $Level (ops.json)"
}
function Remove-Op([string]$Nick) {
    if (Test-ServerRunning) {
        $r = Invoke-Rcon @("deop $Nick"); Write-Host ($r -join "`n")
        Write-ActionLog "ADMIN: deop $Nick через RCON: $($r -join ' ')"; return
    }
    $ops = @(Get-Ops)
    $left = @($ops | Where-Object { $_.name -ne $Nick })
    if ($left.Count -eq $ops.Count) { Write-Info "$Nick нет в списке операторов."; return }
    Save-Ops $left
    Write-Ok "$Nick больше не оператор."
    Write-ActionLog "ADMIN: снят OP с $Nick (ops.json)"
}
function Invoke-Live([string]$Command) {
    if (-not (Test-ServerRunning)) { Write-Err 'Это действие доступно только при запущенном сервере.'; return }
    $r = Invoke-Rcon @($Command)
    Write-Host ($r -join "`n")
    Write-ActionLog "ADMIN: $Command -> $($r -join ' ')"
}
function Show-Rights {
    Write-Title 'Проверка прав доступа'
    $ops = @(Get-Ops)
    if ($ops.Count -eq 0) { Write-Warn 'Операторов нет. Назначьте владельца (пункт 1). Без операторов spawn-protection не действует.' }
    $names = @{ 4 = 'владелец/админ: все команды, включая stop'; 3 = 'модератор+: kick, ban, op'; 2 = 'модератор: gamemode, tp, командные блоки'; 1 = 'обход защиты спавна' }
    foreach ($o in $ops) { Write-Host ('  {0,-16} уровень {1} — {2}' -f $o.name, $o.level, $names[[int]$o.level]) }
    $p = Get-ServerProps
    Write-Host ''
    Write-Host ("online-mode={0}  white-list={1}  enforce-whitelist={2}  spawn-protection={3}  op-permission-level={4}" -f `
        $p['online-mode'], $p['white-list'], $p['enforce-whitelist'], $p['spawn-protection'], $p['op-permission-level'])
    if ($p['online-mode'] -ne 'true') { Write-Err 'online-mode=false: любой может зайти под чужим ником! Верните true.' }
    if ($p['white-list'] -ne 'true') { Write-Warn 'Whitelist выключен: зайти может любой, кто знает адрес. Для сервера друзей рекомендуется включить (пункт 6).' }
    foreach ($f in @($OpsFile, $PropsFile, (Join-Path $ServerDir 'whitelist.json'))) {
        if (Test-Path $f) {
            try { $fs = [IO.File]::Open($f, 'Open', 'ReadWrite', 'ReadWrite'); $fs.Close(); Write-Ok "Запись разрешена: $(Split-Path $f -Leaf)" }
            catch { Write-Err "Нет доступа на запись: $f" }
        }
    }
}

while ($true) {
    Write-Title 'Эхо Пустоты — администрирование'
    if (Test-ServerRunning) { Write-Ok 'Сервер запущен' } else { Write-Info 'Сервер остановлен (часть действий — только при запущенном сервере)' }
    Write-Host '  [1] Назначить владельца — OP уровень 4'
    Write-Host '  [2] Добавить модератора — OP уровень 2 или 3 (сервер должен быть остановлен)'
    Write-Host '  [3] Снять права оператора'
    Write-Host '  [4] Добавить в whitelist          [5] Убрать из whitelist'
    Write-Host '  [6] Включить whitelist            [7] Выключить whitelist'
    Write-Host '  [8] Кикнуть игрока                [9] Забанить игрока       [10] Разбанить'
    Write-Host '  [11] Проверка прав доступа        [12] Журнал действий администрации'
    Write-Host '  [0] Выход'
    $c = Read-Host 'Выбор'
    try {
        switch ($c) {
            '1' { $n = Read-Nick; if ($n) { Set-OpLevel $n 4 } }
            '2' { $n = Read-Nick; if ($n) { $l = Read-Host 'Уровень (2 — модератор, 3 — старший модератор)'; if ($l -match '^[23]$') { Set-OpLevel $n ([int]$l) } else { Write-Err 'Уровень 2 или 3' } } }
            '3' { $n = Read-Nick; if ($n) { Remove-Op $n } }
            '4' { $n = Read-Nick; if ($n) { Invoke-Live "whitelist add $n" } }
            '5' { $n = Read-Nick; if ($n) { Invoke-Live "whitelist remove $n" } }
            '6' { if (Test-ServerRunning) { Invoke-Live 'whitelist on' } ; Set-ServerProp 'white-list' 'true'; Set-ServerProp 'enforce-whitelist' 'true'; Write-ActionLog 'ADMIN: whitelist включён'; Write-Ok 'Whitelist включён. Не забудьте добавить себя (пункт 4).' }
            '7' { if (Test-ServerRunning) { Invoke-Live 'whitelist off' } ; Set-ServerProp 'white-list' 'false'; Set-ServerProp 'enforce-whitelist' 'false'; Write-ActionLog 'ADMIN: whitelist выключен'; Write-Ok 'Whitelist выключен.' }
            '8' { $n = Read-Nick; if ($n) { $why = Read-Host 'Причина'; Invoke-Live "kick $n $why" } }
            '9' { $n = Read-Nick; if ($n) { $why = Read-Host 'Причина'; Invoke-Live "ban $n $why" } }
            '10' { $n = Read-Nick; if ($n) { Invoke-Live "pardon $n" } }
            '11' { Show-Rights }
            '12' { if (Test-Path $ActionLog) { Get-Content $ActionLog -Encoding UTF8 -Tail 40 } else { Write-Info 'Журнал пуст.' } }
            '0' { exit 0 }
            '' { exit 0 }
            default { Write-Err 'Нет такого пункта.' }
        }
    } catch { Write-Err $_.Exception.Message }
}
