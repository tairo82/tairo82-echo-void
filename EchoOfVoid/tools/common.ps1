# Общие функции для скриптов управления сервером «Эхо Пустоты».
# Совместимо с Windows PowerShell 5.1 (встроен в Windows 10/11).
# Подключается в других скриптах через:  . "$PSScriptRoot\common.ps1"

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch { }
try { [Console]::InputEncoding = [Text.Encoding]::UTF8 } catch { }

$script:Root          = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$script:ServerDir     = Join-Path $Root 'server'
$script:ScriptsDir    = Join-Path $Root 'scripts'
$script:ToolsDir      = Join-Path $Root 'tools'
$script:BackupDir     = Join-Path $Root 'backups'
$script:SettingsFile  = Join-Path $ScriptsDir 'settings.ini'
$script:PropsFile     = Join-Path $ServerDir 'server.properties'
$script:ActionLog     = Join-Path $ServerDir 'logs\echo-actions.log'
$script:StopFlag      = Join-Path $ServerDir '.echo-stop-requested'
$script:JvmMarker     = '-DechoOfVoid.server=true'
$script:Utf8NoBom     = New-Object System.Text.UTF8Encoding($false)
$script:MavenBase     = 'https://maven.neoforged.net/releases/net/neoforged/neoforge'
$script:MavenApi      = 'https://maven.neoforged.net/api/maven/versions/releases/net/neoforged/neoforge'

# ---------- Вывод ----------
function Write-Title([string]$Text) {
    Write-Host ''
    Write-Host ('=' * 64) -ForegroundColor DarkMagenta
    Write-Host ("  " + $Text) -ForegroundColor Magenta
    Write-Host ('=' * 64) -ForegroundColor DarkMagenta
}
function Write-Ok([string]$Text)   { Write-Host "[ OK ] $Text" -ForegroundColor Green }
function Write-Info([string]$Text) { Write-Host "[INFO] $Text" -ForegroundColor Cyan }
function Write-Warn([string]$Text) { Write-Host "[ВНИМАНИЕ] $Text" -ForegroundColor Yellow }
function Write-Err([string]$Text)  { Write-Host "[ОШИБКА] $Text" -ForegroundColor Red }

function Confirm-Action([string]$Question, [string]$Expected = 'Y', [string]$Alternative = '') {
    $answer = Read-Host "$Question"
    if ($null -eq $answer) { return $false }
    $a = $answer.Trim()
    if ($Expected -eq 'Y') { return ($a -match '^(y|yes|д|да)$') }
    return ($a -ceq $Expected -or ($Alternative -and $a -ceq $Alternative))
}

# ---------- Журнал действий ----------
function Write-ActionLog([string]$Message) {
    try {
        $dir = Split-Path $ActionLog -Parent
        if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
        $user = $env:USERNAME
        $line = '[{0}] [{1}] {2}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $user, $Message
        [IO.File]::AppendAllText($ActionLog, $line + "`r`n", $Utf8NoBom)
    } catch { Write-Warn "Не удалось записать журнал действий: $($_.Exception.Message)" }
}

# ---------- Файлы в UTF-8 без BOM ----------
function Read-TextLines([string]$Path) {
    if (-not (Test-Path $Path)) { return @() }
    return [IO.File]::ReadAllLines($Path, [Text.Encoding]::UTF8)
}
function Write-TextLines([string]$Path, [string[]]$Lines) {
    # Сначала пишем во временный файл, потом заменяем — защита от обрыва записи.
    $tmp = "$Path.tmp"
    [IO.File]::WriteAllLines($tmp, $Lines, $Utf8NoBom)
    if (Test-Path $Path) { Remove-Item $Path -Force }
    Move-Item $tmp $Path
}

# ---------- Настройки (scripts\settings.ini) ----------
function Get-Settings {
    $s = @{
        RAM_MAX = '4G'; RAM_MIN = '2G'; JAVA_EXE = ''; NEOFORGE_VERSION = '21.1.268'
        AUTO_RESTART = 'false'; AUTO_BACKUP_MINUTES = '180'; BACKUP_INCLUDE_MODS = 'false'
        BACKUP_ON_STOP = 'true'; STOP_WARNING_SECONDS = '10'; EXTRA_JVM_ARGS = ''
    }
    foreach ($line in (Read-TextLines $SettingsFile)) {
        $t = $line.Trim()
        if ($t -eq '' -or $t.StartsWith(';') -or $t.StartsWith('#')) { continue }
        $i = $t.IndexOf('=')
        if ($i -lt 1) { continue }
        $s[$t.Substring(0, $i).Trim()] = $t.Substring($i + 1).Trim()
    }
    return $s
}
function Set-Setting([string]$Key, [string]$Value) {
    $lines = @(Read-TextLines $SettingsFile)
    $found = $false
    for ($i = 0; $i -lt $lines.Count; $i++) {
        if ($lines[$i] -match ('^\s*' + [regex]::Escape($Key) + '\s*=')) { $lines[$i] = "$Key=$Value"; $found = $true }
    }
    if (-not $found) { $lines += "$Key=$Value" }
    Write-TextLines $SettingsFile $lines
}
function Test-True([string]$Value) { return ($Value -match '^(true|1|yes|да)$') }

# ---------- server.properties ----------
function Get-ServerProps {
    $p = @{}
    foreach ($line in (Read-TextLines $PropsFile)) {
        if ($line.StartsWith('#')) { continue }
        $i = $line.IndexOf('=')
        if ($i -lt 1) { continue }
        $p[$line.Substring(0, $i)] = $line.Substring($i + 1)
    }
    return $p
}
function Set-ServerProp([string]$Key, [string]$Value) {
    $lines = @(Read-TextLines $PropsFile)
    $found = $false
    for ($i = 0; $i -lt $lines.Count; $i++) {
        if ($lines[$i].StartsWith("$Key=")) { $lines[$i] = "$Key=$Value"; $found = $true }
    }
    if (-not $found) { $lines += "$Key=$Value" }
    Write-TextLines $PropsFile $lines
}
function Get-ServerPort { $p = Get-ServerProps; if ($p['server-port']) { return [int]$p['server-port'] }; return 25565 }
function Get-LevelName  { $p = Get-ServerProps; if ($p['level-name']) { return $p['level-name'] }; return 'world' }

function New-RandomPassword([int]$Length = 32) {
    $chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'
    $rng = New-Object System.Security.Cryptography.RNGCryptoServiceProvider
    $bytes = New-Object byte[] $Length
    $rng.GetBytes($bytes)
    $sb = New-Object System.Text.StringBuilder
    foreach ($b in $bytes) { [void]$sb.Append($chars[$b % $chars.Length]) }
    return $sb.ToString()
}

# RCON нужен скриптам STOP/RESTART/BACKUP/STATUS/ADMIN. Пароль создаётся случайно и хранится только локально.
function Initialize-Rcon {
    if (-not (Test-Path $PropsFile)) { throw "Не найден $PropsFile" }
    $p = Get-ServerProps
    if ($p['enable-rcon'] -ne 'true') { Set-ServerProp 'enable-rcon' 'true' }
    if (-not $p['rcon.port']) { Set-ServerProp 'rcon.port' '25575' }
    if (-not $p['rcon.password']) {
        Set-ServerProp 'rcon.password' (New-RandomPassword 32)
        Write-Ok 'Сгенерирован случайный пароль RCON (server.properties). Никому его не передавайте.'
        Write-ActionLog 'Сгенерирован пароль RCON'
    }
}

# ---------- Java ----------
function Invoke-Capture([string]$Exe, [string]$Arguments) {
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = $Exe
    $psi.Arguments = $Arguments
    $psi.UseShellExecute = $false
    $psi.RedirectStandardOutput = $true
    $psi.RedirectStandardError = $true
    $psi.CreateNoWindow = $true
    $proc = [Diagnostics.Process]::Start($psi)
    $out = $proc.StandardOutput.ReadToEndAsync()
    $err = $proc.StandardError.ReadToEnd()
    $proc.WaitForExit()
    return @{ ExitCode = $proc.ExitCode; Output = ($out.Result + "`n" + $err) }
}

function Test-JavaExe([string]$Exe) {
    $r = @{ Path = $Exe; Ok = $false; Version = ''; Is64 = $false; Major = 0; Text = '' }
    if (-not $Exe -or -not (Test-Path $Exe)) { return $r }
    try { $c = Invoke-Capture $Exe '-version' } catch { return $r }
    $r.Text = $c.Output
    $m = [regex]::Match($c.Output, 'version "([0-9]+)(\.[^"]*)?"')
    if ($m.Success) { $r.Major = [int]$m.Groups[1].Value; $r.Version = $m.Groups[1].Value + $m.Groups[2].Value }
    $r.Is64 = ($c.Output -match '64-Bit')
    $r.Ok = ($r.Major -eq 21 -and $r.Is64)
    return $r
}

function Get-JavaCandidates {
    $list = New-Object System.Collections.Generic.List[string]
    $s = Get-Settings
    if ($s['JAVA_EXE']) { $list.Add($s['JAVA_EXE']) }
    if ($env:JAVA_HOME) { $list.Add((Join-Path $env:JAVA_HOME 'bin\java.exe')) }
    try { foreach ($c in @(Get-Command java.exe -All -ErrorAction SilentlyContinue)) { $list.Add($c.Source) } } catch { }
    foreach ($pattern in @(
        "$env:ProgramFiles\Microsoft\jdk-21*\bin\java.exe",
        "$env:ProgramFiles\Eclipse Adoptium\jdk-21*\bin\java.exe",
        "$env:ProgramFiles\Java\jdk-21*\bin\java.exe",
        "$env:ProgramFiles\Zulu\zulu-21*\bin\java.exe",
        "$env:ProgramFiles\BellSoft\LibericaJDK-21*\bin\java.exe")) {
        foreach ($f in @(Get-ChildItem $pattern -ErrorAction SilentlyContinue)) { $list.Add($f.FullName) }
    }
    return ($list | Select-Object -Unique)
}

# Возвращает первую найденную Java 21 x64 (или $null) и печатает, что найдено.
function Find-Java([switch]$Quiet) {
    $bad = @()
    foreach ($c in (Get-JavaCandidates)) {
        $j = Test-JavaExe $c
        if ($j.Ok) {
            if (-not $Quiet) { Write-Ok "Java $($j.Version) x64: $($j.Path)" }
            return $j
        }
        if ($j.Major -gt 0) { $bad += $j }
    }
    if (-not $Quiet) {
        foreach ($b in $bad) {
            $arch = 'x86 (32-bit)'; if ($b.Is64) { $arch = 'x64' }
            Write-Warn "Найдена неподходящая Java $($b.Version) $arch : $($b.Path)"
        }
    }
    return $null
}

# ---------- NeoForge ----------
function Get-NeoForgeArgsFile([string]$Version) {
    return Join-Path $ServerDir "libraries\net\neoforged\neoforge\$Version\win_args.txt"
}
function Get-InstalledNeoForge {
    $dir = Join-Path $ServerDir 'libraries\net\neoforged\neoforge'
    if (-not (Test-Path $dir)) { return @() }
    return @(Get-ChildItem $dir -Directory | Where-Object { Test-Path (Join-Path $_.FullName 'win_args.txt') } | ForEach-Object { $_.Name })
}

# ---------- Состояние сервера ----------
function Get-ServerProcess {
    try {
        $procs = @(Get-CimInstance Win32_Process -Filter "Name='java.exe' OR Name='javaw.exe'" -ErrorAction Stop |
            Where-Object { $_.CommandLine -and $_.CommandLine.Contains($JvmMarker) })
        return $procs
    } catch { return @() }
}
function Test-PortListening([int]$Port) {
    try {
        $c = @(Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction Stop)
        return ($c.Count -gt 0)
    } catch {
        # Get-NetTCPConnection недоступен — пробуем netstat
        $n = netstat -ano -p TCP | Select-String (":$Port\s+.*LISTENING")
        return ($null -ne $n)
    }
}
function Test-ServerRunning { return ((Get-ServerProcess).Count -gt 0) }

# ---------- RCON (протокол Source RCON, используется Minecraft) ----------
function Read-RconExact($Stream, [int]$Count) {
    $buf = New-Object byte[] $Count
    $off = 0
    while ($off -lt $Count) {
        $r = $Stream.Read($buf, $off, $Count - $off)
        if ($r -le 0) { throw 'RCON: соединение закрыто сервером' }
        $off += $r
    }
    return ,$buf
}
function Send-RconPacket($Stream, [int]$Id, [int]$Type, [string]$Body) {
    $b = [Text.Encoding]::UTF8.GetBytes($Body)
    $len = 10 + $b.Length
    $buf = New-Object byte[] ($len + 4)
    [BitConverter]::GetBytes([int]$len).CopyTo($buf, 0)
    [BitConverter]::GetBytes([int]$Id).CopyTo($buf, 4)
    [BitConverter]::GetBytes([int]$Type).CopyTo($buf, 8)
    $b.CopyTo($buf, 12)
    $Stream.Write($buf, 0, $buf.Length)
    $Stream.Flush()
}
function Receive-RconPacket($Stream) {
    $head = Read-RconExact $Stream 4
    $len = [BitConverter]::ToInt32($head, 0)
    if ($len -lt 10 -or $len -gt 1048576) { throw "RCON: неверный размер пакета ($len)" }
    $data = Read-RconExact $Stream $len
    return @{
        Id   = [BitConverter]::ToInt32($data, 0)
        Type = [BitConverter]::ToInt32($data, 4)
        Body = [Text.Encoding]::UTF8.GetString($data, 8, $len - 10)
    }
}

# Выполняет одну или несколько команд через RCON. Возвращает массив ответов.
function Invoke-Rcon([string[]]$Commands, [int]$TimeoutMs = 30000) {
    $p = Get-ServerProps
    if ($p['enable-rcon'] -ne 'true' -or -not $p['rcon.password']) { throw 'RCON выключен или не задан пароль (запустите сервер через START.bat).' }
    $port = 25575; if ($p['rcon.port']) { $port = [int]$p['rcon.port'] }
    $client = New-Object System.Net.Sockets.TcpClient
    try {
        $iar = $client.BeginConnect('127.0.0.1', $port, $null, $null)
        if (-not $iar.AsyncWaitHandle.WaitOne(5000)) { throw "RCON: нет ответа на 127.0.0.1:$port" }
        $client.EndConnect($iar)
        $client.ReceiveTimeout = $TimeoutMs
        $client.SendTimeout = $TimeoutMs
        $stream = $client.GetStream()
        Send-RconPacket $stream 1 3 $p['rcon.password']
        $auth = Receive-RconPacket $stream
        if ($auth.Id -eq -1) { throw 'RCON: неверный пароль' }
        $results = @()
        $id = 10
        foreach ($cmd in $Commands) {
            $id++
            Send-RconPacket $stream $id 2 $cmd
            $resp = Receive-RconPacket $stream
            $body = $resp.Body
            # Длинные ответы приходят несколькими пакетами
            Start-Sleep -Milliseconds 50
            while ($client.Available -gt 0) { $body += (Receive-RconPacket $stream).Body; Start-Sleep -Milliseconds 50 }
            $results += $body
        }
        return ,$results
    } finally { $client.Close() }
}
function Test-Rcon {
    try { [void](Invoke-Rcon @('list') 5000); return $true } catch { return $false }
}

# ---------- Разное ----------
function Format-Size([double]$Bytes) {
    if ($Bytes -ge 1GB) { return ('{0:N2} ГБ' -f ($Bytes / 1GB)) }
    if ($Bytes -ge 1MB) { return ('{0:N1} МБ' -f ($Bytes / 1MB)) }
    return ('{0:N0} КБ' -f ($Bytes / 1KB))
}
function Get-FolderSize([string]$Path) {
    if (-not (Test-Path $Path)) { return 0 }
    $sum = (Get-ChildItem $Path -Recurse -File -Force -ErrorAction SilentlyContinue | Measure-Object Length -Sum).Sum
    if ($null -eq $sum) { return 0 }
    return [double]$sum
}
function Get-FreeSpace([string]$Path) {
    $drive = (Resolve-Path $Path).Path.Substring(0, 1)
    return [double](Get-PSDrive $drive).Free
}
function Get-TotalRamGB {
    try { return [math]::Round((Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory / 1GB, 1) } catch { return 0 }
}
# Рекомендация RAM для модового сервера на 30 игроков; никогда не забираем всю память ПК.
function Get-RamRecommendation([double]$TotalGB) {
    if ($TotalGB -le 0)  { return @{ Max = '4G'; Min = '2G'; Note = 'не удалось определить объём RAM, ставлю безопасные 4 ГБ' } }
    if ($TotalGB -lt 6)  { return @{ Max = '2G'; Min = '1G'; Note = 'мало памяти: сервер будет работать только для нескольких игроков без модов' } }
    if ($TotalGB -lt 10) { return @{ Max = '3G'; Min = '2G'; Note = 'памяти хватит на небольшую сборку и 5–10 игроков' } }
    if ($TotalGB -lt 20) { return @{ Max = '6G'; Min = '2G'; Note = 'оптимально для 30 игроков с умеренным набором модов; ~10 ГБ остаётся Windows и игре' } }
    if ($TotalGB -lt 40) { return @{ Max = '8G'; Min = '4G'; Note = 'с запасом для 30 игроков и крупной сборки' } }
    return @{ Max = '10G'; Min = '4G'; Note = 'больше 10–12 ГБ серверу Minecraft обычно не нужно: лишняя память удлиняет паузы GC' }
}

# ---------- Блокировка резервного копирования ----------
$script:BackupLock = Join-Path $BackupDir '.backup.lock'
function Test-BackupLock {
    if (-not (Test-Path $BackupLock)) { return $false }
    $lockPid = 0
    [void][int]::TryParse(((Get-Content $BackupLock -Raw -ErrorAction SilentlyContinue) + '').Trim(), [ref]$lockPid)
    if ($lockPid -gt 0 -and (Get-Process -Id $lockPid -ErrorAction SilentlyContinue)) { return $true }
    Remove-Item $BackupLock -Force -ErrorAction SilentlyContinue   # устаревшая блокировка
    return $false
}
function Wait-BackupLock([int]$TimeoutSeconds = 1800) {
    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    $said = $false
    while ((Test-BackupLock) -and (Get-Date) -lt $deadline) {
        if (-not $said) { Write-Info 'Идёт создание резервной копии — жду завершения…'; $said = $true }
        Start-Sleep -Seconds 2
    }
}

function Assert-ServerStopped([string]$Action) {
    if (Test-ServerRunning) {
        Write-Err "Сервер запущен. Для действия «$Action» его нужно остановить (STOP.bat)."
        exit 2
    }
}
