# Рисует круглую иконку приложения в стиле системных: прозрачный фон,
# оранжевый круг и белый калькулятор по центру.
param(
  [string]$Out = "C:\Mi Band 9\vela\src\common\app-icon.png"
)

Add-Type -AssemblyName System.Drawing

$size = 192
$bmp = New-Object System.Drawing.Bitmap $size, $size, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g.Clear([System.Drawing.Color]::Transparent)

$orange = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 255, 106, 18))
$white = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 255, 255, 255))

# Круг с отступом ~17% — маленький, как у системных иконок браслета.
$d = 128
$g.FillEllipse($orange, 32, 32, $d, $d)

# Корпус калькулятора.
$body = New-Object System.Drawing.Drawing2D.GraphicsPath
$bx = 66; $by = 54; $bw = 60; $bh = 84; $br = 12
$body.AddArc($bx, $by, $br * 2, $br * 2, 180, 90)
$body.AddArc($bx + $bw - $br * 2, $by, $br * 2, $br * 2, 270, 90)
$body.AddArc($bx + $bw - $br * 2, $by + $bh - $br * 2, $br * 2, $br * 2, 0, 90)
$body.AddArc($bx, $by + $bh - $br * 2, $br * 2, $br * 2, 90, 90)
$body.CloseFigure()
$g.FillPath($white, $body)

# Экран и кнопки — вырезы цветом круга, чтобы читались на маленьком размере.
$g.FillRectangle($orange, 75, 66, 42, 17)

$kx = 83
$ky = 93
$ks = 9
$step = 16
for ($row = 0; $row -lt 3; $row++) {
  for ($col = 0; $col -lt 2; $col++) {
    $x = $kx + $col * $step
    $y = $ky + $row * $step
    $g.FillEllipse($orange, $x, $y, $ks, $ks)
  }
}

$g.Dispose()
$bmp.Save($Out, [System.Drawing.Imaging.ImageFormat]::Png)
$bmp.Dispose()

"иконка: $Out (${size}x${size}, круг $d)"
