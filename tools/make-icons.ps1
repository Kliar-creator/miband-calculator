Add-Type -AssemblyName System.Drawing

function New-RoundedPath([double]$x, [double]$y, [double]$w, [double]$h, [double]$r) {
    $p = New-Object System.Drawing.Drawing2D.GraphicsPath
    $d = $r * 2
    if ($d -gt $w) { $d = $w }
    if ($d -gt $h) { $d = $h }
    $p.AddArc([float]$x, [float]$y, [float]$d, [float]$d, 180, 90)
    $p.AddArc([float]($x + $w - $d), [float]$y, [float]$d, [float]$d, 270, 90)
    $p.AddArc([float]($x + $w - $d), [float]($y + $h - $d), [float]$d, [float]$d, 0, 90)
    $p.AddArc([float]$x, [float]($y + $h - $d), [float]$d, [float]$d, 90, 90)
    $p.CloseFigure()
    return $p
}

function New-Icon([int]$size, [string]$path, [bool]$maskable) {
    $bmp = New-Object System.Drawing.Bitmap($size, $size)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality

    $s = $size / 512.0

    # Фон
    $bgRect = New-Object System.Drawing.Rectangle(0, 0, $size, $size)
    $bgBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
        $bgRect,
        [System.Drawing.Color]::FromArgb(27, 27, 33),
        [System.Drawing.Color]::FromArgb(0, 0, 0),
        45.0)
    $bgPath = New-RoundedPath 0 0 $size $size (116 * $s)
    $g.FillPath($bgBrush, $bgPath)

    # Оранжевый экран
    $pad = if ($maskable) { 150 * $s } else { 116 * $s }
    $side = $size - 2 * $pad
    $accentRect = New-Object System.Drawing.RectangleF($pad, $pad, $side, $side)
    $accentBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
        $accentRect,
        [System.Drawing.Color]::FromArgb(255, 154, 77),
        [System.Drawing.Color]::FromArgb(255, 90, 0),
        90.0)
    $accentPath = New-RoundedPath $pad $pad $side $side (84 * $s)
    $g.FillPath($accentBrush, $accentPath)

    # Знак «=»
    $ink = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(22, 8, 0))
    $barW = 140 * $s
    $barH = 26 * $s
    $barX = $pad + ($side - $barW) / 2
    $barY1 = $pad + $side * 0.33 - $barH / 2
    $barY2 = $pad + $side * 0.58 - $barH / 2
    $r = 13 * $s
    $p1 = New-RoundedPath $barX $barY1 $barW $barH $r
    $p2 = New-RoundedPath $barX $barY2 $barW $barH $r
    $g.FillPath($ink, $p1)
    $g.FillPath($ink, $p2)

    $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)

    $p1.Dispose(); $p2.Dispose(); $ink.Dispose(); $accentPath.Dispose()
    $accentBrush.Dispose(); $bgPath.Dispose(); $bgBrush.Dispose()
    $g.Dispose(); $bmp.Dispose()
}

$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$out = Join-Path $root 'icons'
if (-not (Test-Path $out)) { New-Item -ItemType Directory -Path $out | Out-Null }

New-Icon 180 (Join-Path $out 'icon-180.png') $false
New-Icon 192 (Join-Path $out 'icon-192.png') $false
New-Icon 512 (Join-Path $out 'icon-512.png') $false
New-Icon 512 (Join-Path $out 'icon-maskable-512.png') $true

Get-ChildItem $out | Select-Object Name, Length
