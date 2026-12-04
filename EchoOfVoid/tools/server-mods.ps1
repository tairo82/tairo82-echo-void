# Устанавливает моды сервера из tools\server-mods.json с официального Modrinth (api.modrinth.com).
# Каждый файл проверяется по SHA-512 из Modrinth. Прежние версии этих модов не удаляются,
# а переносятся в server\backups\mods-replaced-<дата>. Посторонние моды в server\mods не трогаются.
. "$PSScriptRoot\common.ps1"

Write-Title 'Эхо Пустоты — моды сервера (Modrinth)'
Assert-ServerStopped 'установка модов'
try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12 } catch { }

$manifest = ConvertFrom-Json -InputObject ([IO.File]::ReadAllText((Join-Path $ToolsDir 'server-mods.json'), [Text.Encoding]::UTF8))
$modsDir = Join-Path $ServerDir 'mods'
if (-not (Test-Path $modsDir)) { New-Item -ItemType Directory -Path $modsDir -Force | Out-Null }
$stateFile = Join-Path $modsDir '.echo-managed.json'
$managed = @()
if (Test-Path $stateFile) { $parsed = ConvertFrom-Json -InputObject ([IO.File]::ReadAllText($stateFile, [Text.Encoding]::UTF8)); $managed = @($parsed) }

$api = 'https://api.modrinth.com/v2'
$headers = @{ 'User-Agent' = 'EchoOfVoid-ServerTools/1.0' }
$installed = @()
$failed = $false
foreach ($m in @($manifest.mods)) {
    $proj = [string]$m.project
    $want = [string]$m.version
    if ($proj -notmatch '^[a-z0-9_-]{2,64}$') { Write-Err "Некорректное имя проекта: $proj"; $failed = $true; continue }
    try {
        $resp = Invoke-RestMethod -Uri "$api/project/$proj/version" -Headers $headers -TimeoutSec 60
        $versions = @($resp)   # сначала в переменную: в PS 5.1 массив из конвейера не разворачивается
        $v = $versions | Where-Object { $_.version_number -eq $want -or $_.id -eq $want } | Select-Object -First 1
        if (-not $v) { throw "версия $want не найдена" }
        if (@($v.loaders) -notcontains $manifest.loader -or @($v.game_versions) -notcontains $manifest.minecraft) {
            throw "версия $want не для $($manifest.loader) $($manifest.minecraft)"
        }
        $file = @($v.files | Where-Object { $_.primary }) | Select-Object -First 1
        if (-not $file) { $file = @($v.files)[0] }
        if ($file.filename -notmatch '^[\w.+\-() ]+\.jar$') { throw "недопустимое имя файла $($file.filename)" }
        if (([Uri]$file.url).Host -ne 'cdn.modrinth.com') { throw "файл не с cdn.modrinth.com: $($file.url)" }
        $sha512 = ([string]$file.hashes.sha512).ToLowerInvariant()
        $dest = Join-Path $modsDir $file.filename
        if ((Test-Path $dest) -and (Get-FileHash $dest -Algorithm SHA512).Hash.ToLowerInvariant() -eq $sha512) {
            Write-Ok "$proj $want — уже установлен и проверен"
        } else {
            $partial = "$dest.partial"
            Invoke-WebRequest -UseBasicParsing -Uri $file.url -OutFile $partial -Headers $headers -TimeoutSec 600
            if ((Get-FileHash $partial -Algorithm SHA512).Hash.ToLowerInvariant() -ne $sha512) {
                Remove-Item $partial -Force
                throw 'SHA-512 не совпадает, файл удалён'
            }
            if (Test-Path $dest) { Remove-Item $dest -Force }
            Move-Item $partial $dest
            Write-Ok "$proj $want — скачан, SHA-512 совпадает ($($file.filename))"
            Write-ActionLog "MODS: установлен $($file.filename) (sha512 $sha512)"
        }
        $installed += [string]$file.filename
    } catch {
        Write-Err "$proj : $($_.Exception.Message)"
        $failed = $true
    }
}

# Прежние версии управляемых модов — в резерв, а не в корзину
$old = @($managed | Where-Object { $installed -notcontains $_ -and (Test-Path (Join-Path $modsDir $_)) })
if (-not $failed -and $old.Count -gt 0) {
    $keep = Join-Path $ServerDir ("backups\mods-replaced-" + (Get-Date -Format 'yyyy-MM-dd_HH-mm-ss'))
    New-Item -ItemType Directory -Path $keep -Force | Out-Null
    foreach ($f in $old) { Move-Item (Join-Path $modsDir $f) $keep; Write-Info "Старая версия перенесена: $f -> $keep" }
    Write-ActionLog "MODS: старые версии перенесены в $keep"
}
if (-not $failed) {
    $json = ConvertTo-Json -InputObject @($installed)
    [IO.File]::WriteAllText($stateFile, $json, $Utf8NoBom)
    Write-Ok 'Моды сервера соответствуют tools\server-mods.json (и лаунчеру).'
    Write-Info 'Голосовой чат слушает UDP-порт 24454 — для игроков из интернета он нужен так же, как TCP 25565.'
    exit 0
}
Write-Err 'Не все моды установлены. Проверьте интернет и запустите снова (scripts\MODS.bat).'
exit 1
