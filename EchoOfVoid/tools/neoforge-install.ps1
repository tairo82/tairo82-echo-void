# Скачивает официальный установщик NeoForge, проверяет SHA-256 и устанавливает Dedicated Server в папку server\.
param([Parameter(Mandatory = $true)][string]$Version)
. "$PSScriptRoot\common.ps1"

if ($Version -notmatch '^21\.1\.\d+$') { Write-Err "Неверная версия NeoForge: $Version"; exit 1 }
$java = Find-Java -Quiet
if (-not $java) { Write-Err 'Java 21 x64 не найдена (запустите INSTALL.bat).'; exit 1 }

try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12 } catch { }

$dlDir = Join-Path $ToolsDir 'downloads'
if (-not (Test-Path $dlDir)) { New-Item -ItemType Directory -Path $dlDir -Force | Out-Null }
$jarName = "neoforge-$Version-installer.jar"
$jar = Join-Path $dlDir $jarName
$url = "$MavenBase/$Version/$jarName"

try {
    $expected = (Invoke-WebRequest -UseBasicParsing -Uri "$url.sha256" -TimeoutSec 60).Content
    if ($expected -is [byte[]]) { $expected = [Text.Encoding]::ASCII.GetString($expected) }
    $expected = $expected.Trim().Split(' ')[0].ToLowerInvariant()
} catch {
    Write-Err "Не удалось получить контрольную сумму с $url.sha256 : $($_.Exception.Message)"
    exit 1
}
if ($expected -notmatch '^[0-9a-f]{64}$') { Write-Err 'Сервер вернул некорректную контрольную сумму.'; exit 1 }

$needDownload = $true
if (Test-Path $jar) {
    if ((Get-FileHash $jar -Algorithm SHA256).Hash.ToLowerInvariant() -eq $expected) { $needDownload = $false; Write-Ok 'Установщик уже скачан и проверен.' }
}
if ($needDownload) {
    Write-Info "Скачиваю $url"
    $partial = "$jar.partial"
    try {
        Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $partial -TimeoutSec 600
    } catch {
        if (Test-Path $partial) { Remove-Item $partial -Force }
        Write-Err "Ошибка загрузки: $($_.Exception.Message)"; exit 1
    }
    $actual = (Get-FileHash $partial -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($actual -ne $expected) {
        Remove-Item $partial -Force
        Write-Err "SHA-256 не совпадает! Ожидалось $expected, получено $actual. Файл удалён."
        exit 1
    }
    if (Test-Path $jar) { Remove-Item $jar -Force }
    Move-Item $partial $jar
    Write-Ok "SHA-256 совпадает: $expected"
}

Write-Info "Устанавливаю NeoForge $Version в $ServerDir (это займёт 1–5 минут)…"
Push-Location $ServerDir
try {
    & $java.Path -jar $jar --installServer $ServerDir
    $code = $LASTEXITCODE
} finally { Pop-Location }
if ($code -ne 0 -or -not (Test-Path (Get-NeoForgeArgsFile $Version))) {
    Write-Err "Установщик завершился с кодом $code. Лог: server\$jarName.log"
    exit 1
}
Write-Ok "NeoForge $Version установлен."
Write-ActionLog "NeoForge $Version установлен (SHA-256 $expected)"
exit 0
