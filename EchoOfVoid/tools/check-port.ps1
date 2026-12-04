# Проверка порта 25565 и сетевых адресов. Только чтение: ничего не открывает, не меняет Firewall
# и не обращается к внешним сервисам (ваш внешний IP никуда не отправляется).
. "$PSScriptRoot\common.ps1"

Write-Title 'Эхо Пустоты — проверка сети и порта'
$port = Get-ServerPort
$running = Test-ServerRunning

if (Test-PortListening $port) {
    if ($running) { Write-Ok "Порт $port открыт сервером и принимает подключения на этом ПК." }
    else { Write-Err "Порт $port занят ДРУГОЙ программой — сервер не запустится. Найдите её: netstat -ano | findstr :$port" }
} else {
    if ($running) { Write-Warn "Сервер запущен, но порт $port ещё не слушается (идёт загрузка мира?)." }
    else { Write-Ok "Порт $port свободен — сервер сможет его занять." }
}
if ($running) {
    try {
        $t = Test-NetConnection -ComputerName 127.0.0.1 -Port $port -WarningAction SilentlyContinue
        if ($t.TcpTestSucceeded) { Write-Ok "Локальное подключение 127.0.0.1:$port работает." } else { Write-Err "Не удалось подключиться к 127.0.0.1:$port." }
    } catch { }
}

Write-Host ''
Write-Host 'Адреса для подключения:' -ForegroundColor White
Write-Host "  С этого ПК:            localhost:$port  (или просто localhost)"
try {
    $ips = @(Get-NetIPAddress -AddressFamily IPv4 -ErrorAction Stop | Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' -and $_.PrefixOrigin -ne 'WellKnown' })
    foreach ($ip in $ips) { Write-Host ("  Из локальной сети:     {0}:{1}   ({2})" -f $ip.IPAddress, $port, $ip.InterfaceAlias) }
} catch { Write-Host '  (не удалось получить локальные адреса — выполните ipconfig)' }
Write-Host '  Через интернет:        только после проброса порта или VPN — см. README, раздел «Доступ для друзей».'
Write-Host '  Голосовой чат:         UDP 24454 (тот же адрес; для интернета — проброс/VPN, как и для 25565).'

Write-Host ''
Write-Host 'Брандмауэр Windows (только просмотр):' -ForegroundColor White
try {
    $rules = @(Get-NetFirewallPortFilter -Protocol TCP -ErrorAction Stop | Where-Object { $_.LocalPort -eq "$port" } | Get-NetFirewallRule -ErrorAction SilentlyContinue | Where-Object { $_.Enabled -eq 'True' -and $_.Direction -eq 'Inbound' })
    if ($rules.Count -gt 0) { $rules | ForEach-Object { Write-Host ("  Правило «{0}»: {1}, профили {2}" -f $_.DisplayName, $_.Action, $_.Profile) } }
    else { Write-Info "Отдельного входящего правила для TCP $port нет. Для игры с этого же ПК оно не нужно." }
} catch { Write-Info 'Не удалось прочитать правила брандмауэра (это нормально без прав администратора).' }
Write-Host ''
Write-Host 'Скрипт ничего не изменил. Открытие порта — только вручную и по вашему решению (README).'
exit 0
