# Безопасная подготовка обновлений: проверка новых сборок NeoForge 21.1.x (только официальный maven),
# полная резервная копия + снимок модов/конфигов перед любыми изменениями.
. "$PSScriptRoot\common.ps1"

Write-Title 'Эхо Пустоты — обновления'
$s = Get-Settings
$current = $s['NEOFORGE_VERSION']
Write-Host "Установлено: NeoForge $current для Minecraft 1.21.1"

function Get-LatestNeoForge {
    try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12 } catch { }
    $json = Invoke-RestMethod -Uri $MavenApi -TimeoutSec 60
    $v = @($json.versions | Where-Object { $_ -match '^21\.1\.\d+$' } | Sort-Object { [version]$_ })
    return $v[-1]
}

function New-UpdateSnapshot([string]$Label) {
    $snap = Join-Path $ServerDir "backups\update-$(Get-Date -Format 'yyyy-MM-dd_HH-mm-ss')-$Label"
    New-Item -ItemType Directory -Path $snap -Force | Out-Null
    foreach ($d in @('mods', 'config', 'defaultconfigs')) {
        $src = Join-Path $ServerDir $d
        if (Test-Path $src) {
            & robocopy.exe $src (Join-Path $snap $d) /E /R:2 /W:1 /NFL /NDL /NJH /NJS /NP | Out-Null
            if ($LASTEXITCODE -ge 8) { throw "Ошибка копирования $d" }
        }
    }
    foreach ($f in @('server.properties', 'user_jvm_args.txt')) { if (Test-Path (Join-Path $ServerDir $f)) { Copy-Item (Join-Path $ServerDir $f) $snap } }
    Copy-Item $SettingsFile $snap
    return $snap
}

Write-Host ''
Write-Host '  [1] Проверить наличие новой сборки NeoForge 21.1.x'
Write-Host '  [2] Установить новую сборку NeoForge (с резервной копией)'
Write-Host '  [3] Подготовить обновление модов (снимок модов и конфигов)'
Write-Host '  [4] Список установленных модов'
Write-Host '  [5] Откатить NeoForge на ранее установленную сборку'
Write-Host '  [6] Установить/обновить моды сервера по tools\server-mods.json (как в лаунчере)'
$choice = Read-Host 'Выбор (Enter — выход)'

switch ($choice) {
    '1' {
        try { $latest = Get-LatestNeoForge } catch { Write-Err "Нет связи с maven.neoforged.net: $($_.Exception.Message)"; exit 1 }
        if ([version]$latest -gt [version]$current) {
            Write-Warn "Доступна новая сборка: NeoForge $latest (у вас $current)."
            Write-Host "Список изменений: https://github.com/neoforged/NeoForge/releases (ветка 1.21.1)"
        } else { Write-Ok "У вас последняя сборка ($current)." }
    }
    '2' {
        Assert-ServerStopped 'обновление NeoForge'
        try { $latest = Get-LatestNeoForge } catch { Write-Err "Нет связи с maven.neoforged.net: $($_.Exception.Message)"; exit 1 }
        $target = Read-Host "Версия для установки (Enter — $latest)"
        if (-not $target) { $target = $latest }
        if ($target -notmatch '^21\.1\.\d+$') { Write-Err 'Для Minecraft 1.21.1 подходят только версии 21.1.x.'; exit 1 }
        if ($target -eq $current) { Write-Info 'Эта версия уже установлена.'; exit 0 }
        Write-Warn 'Перед обновлением будет создана полная резервная копия и снимок модов/конфигов.'
        Write-Warn 'Проверьте, что ваши моды поддерживают новую сборку NeoForge.'
        if (-not (Confirm-Action "Обновить NeoForge $current -> $target? (Да/Нет)")) { exit 0 }
        if (Test-Path (Join-Path $ServerDir (Get-LevelName))) {
            & "$PSScriptRoot\backup.ps1" -Reason 'before-update'
            if ($LASTEXITCODE -ne 0) { Write-Err 'Резервная копия не создана — обновление отменено.'; exit 1 }
        }
        $snap = New-UpdateSnapshot "neoforge-$current"
        Write-Ok "Снимок модов и конфигов: $snap"
        & "$PSScriptRoot\neoforge-install.ps1" -Version $target
        if ($LASTEXITCODE -ne 0) { Write-Err "Установка не удалась. Сервер остаётся на NeoForge $current."; exit 1 }
        Set-Setting 'NEOFORGE_VERSION' $target
        Write-ActionLog "UPDATE: NeoForge $current -> $target (снимок $snap)"
        Write-Ok "Готово. Старая сборка $current остаётся в libraries — откат: UPDATE.bat, пункт 5."
    }
    '3' {
        $snap = New-UpdateSnapshot 'mods'
        Write-Ok "Снимок модов и конфигов сохранён: $snap"
        Write-Host 'Дальше: остановите сервер, замените jar-файлы в server\mods (только версии для NeoForge 1.21.1),'
        Write-Host 'запустите сервер и проверьте logs\latest.log. Откат — скопируйте файлы из снимка обратно.'
        Write-ActionLog "UPDATE: снимок модов $snap"
        Start-Process explorer.exe (Join-Path $ServerDir 'mods')
    }
    '4' {
        $mods = @(Get-ChildItem (Join-Path $ServerDir 'mods') -Filter '*.jar' -ErrorAction SilentlyContinue | Sort-Object Name)
        if ($mods.Count -eq 0) { Write-Info 'Модов нет.' }
        $mods | ForEach-Object { Write-Host ('  {0}  ({1})' -f $_.Name, (Format-Size $_.Length)) }
    }
    '5' {
        Assert-ServerStopped 'откат NeoForge'
        $inst = @(Get-InstalledNeoForge | Where-Object { $_ -ne $current })
        if ($inst.Count -eq 0) { Write-Info 'Других установленных сборок нет.'; exit 0 }
        Write-Host ('Установлены: ' + ($inst -join ', '))
        $v = Read-Host 'Версия для отката'
        if ($inst -notcontains $v) { Write-Err 'Такой сборки нет.'; exit 1 }
        Set-Setting 'NEOFORGE_VERSION' $v
        Write-ActionLog "UPDATE: откат NeoForge $current -> $v"
        Write-Ok "Сервер будет запускаться на NeoForge $v."
    }
    '6' {
        Assert-ServerStopped 'обновление модов'
        $snap = New-UpdateSnapshot 'mods-sync'
        Write-Ok "Снимок модов и конфигов: $snap"
        & "$PSScriptRoot\server-mods.ps1"
        exit $LASTEXITCODE
    }
    default { Write-Info 'Выход.' }
}
exit 0
