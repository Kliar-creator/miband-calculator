param(
  [int]$Demo,
  [string]$Out
)

# Временно включает режим показа состояния, собирает пакет, ставит его и снимает кадр.
$ErrorActionPreference = 'Stop'
$env:Path = [Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [Environment]::GetEnvironmentVariable("Path", "User")

$root = Split-Path -Parent $PSScriptRoot
$ux = Join-Path $root 'src\pages\index\index.ux'

$env:PYTHONIOENCODING = 'utf-8'
python -c "import io,re; p=r'$ux'; s=io.open(p,encoding='utf-8').read(); s=re.sub(r'var DEMO = \d+', 'var DEMO = $Demo', s, count=1); io.open(p,'w',encoding='utf-8',newline='\n').write(s)"

Push-Location $root
try {
  & npx.cmd aiot build 2>&1 | Select-Object -Last 1
  $rpk = Join-Path $root 'dist\com.micalc.band9.debug.1.0.0.rpk'
  adb push $rpk /data/app/com.micalc.band9.rpk | Out-Null
  adb shell pm install /data/app/com.micalc.band9.rpk | Out-Null
  adb shell am stop com.micalc.band9 | Out-Null
  Start-Sleep -Milliseconds 800
  adb shell am start com.micalc.band9 | Out-Null
  Start-Sleep -Seconds 3
  & node tools\emulator.js shot $Out
} finally {
  Pop-Location
}
