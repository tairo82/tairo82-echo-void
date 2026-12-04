# Характеристики ПК и рекомендация по памяти. Только чтение, ничего не меняет.
param([switch]$NoJava)
. "$PSScriptRoot\common.ps1"

if (-not $NoJava) { Write-Title 'Эхо Пустоты — проверка ПК' }
try {
    $os = Get-CimInstance Win32_OperatingSystem
    Write-Host ("ОС:          {0} {1} (сборка {2})" -f $os.Caption, $os.OSArchitecture, $os.BuildNumber)
    Write-Host ("RAM всего:   {0} ГБ, свободно сейчас: {1} ГБ" -f (Get-TotalRamGB), [math]::Round($os.FreePhysicalMemory / 1MB, 1))
} catch { Write-Warn 'Не удалось прочитать сведения об ОС.' }
try {
    foreach ($cpu in @(Get-CimInstance Win32_Processor)) {
        Write-Host ("Процессор:   {0} — {1} ядер / {2} потоков" -f $cpu.Name.Trim(), $cpu.NumberOfCores, $cpu.NumberOfLogicalProcessors)
    }
} catch { }
try {
    $free = Get-FreeSpace $Root
    Write-Host ("Диск ({0}):   свободно {1}" -f $Root.Substring(0, 2), (Format-Size $free))
    if ($free -lt 10GB) { Write-Warn 'Меньше 10 ГБ свободного места: миру и резервным копиям может не хватить.' }
} catch { }
$rec = Get-RamRecommendation (Get-TotalRamGB)
Write-Host ("Рекомендация: RAM_MAX={0}, RAM_MIN={1} ({2})" -f $rec.Max, $rec.Min, $rec.Note) -ForegroundColor White
if (-not $NoJava) {
    $j = Find-Java
    if (-not $j) { Write-Warn 'Java 21 x64 не найдена — запустите scripts\INSTALL.bat.' }
}
exit 0
