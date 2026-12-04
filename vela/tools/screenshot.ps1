# Снимает экран виртуального браслета через adb.
# Запуск:  powershell -File tools/screenshot.ps1  [имя-файла.png]
param(
  [string]$Out = "preview.png"
)

$env:Path = [Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [Environment]::GetEnvironmentVariable("Path", "User")

$devices = adb devices
$serial = ($devices | Select-String -Pattern "^\S+\s+device$" | ForEach-Object { ($_ -split "\s+")[0] } | Select-Object -First 1)

if (-not $serial) {
  Write-Error "Подключённых устройств нет: сначала запустите node tools/run-emulator.js"
  exit 1
}

$remote = "/data/local/tmp/_screen.png"
adb -s $serial shell screencap -p $remote | Out-Null
adb -s $serial pull $remote $Out | Out-Null
adb -s $serial shell rm $remote | Out-Null

Write-Output "устройство: $serial"
Write-Output "скриншот:   $((Resolve-Path $Out).Path)"
