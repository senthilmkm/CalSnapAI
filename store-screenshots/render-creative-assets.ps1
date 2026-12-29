Add-Type -AssemblyName System.Drawing

$root = 'C:\Workspaces\CalSnapAI'
$outDir = Join-Path $root 'store-screenshots'
$platePath = Join-Path $root 'docs\preview-food-plate.jpg'
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

function New-RoundPath([single]$x, [single]$y, [single]$w, [single]$h, [single]$r) {
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = [Math]::Min($r * 2, [Math]::Min($w, $h))
  $path.AddArc($x, $y, $d, $d, 180, 90)
  $path.AddArc(($x + $w - $d), $y, $d, $d, 270, 90)
  $path.AddArc(($x + $w - $d), ($y + $h - $d), $d, $d, 0, 90)
  $path.AddArc($x, ($y + $h - $d), $d, $d, 90, 90)
  $path.CloseFigure()
  return $path
}

function New-Canvas([int]$width, [int]$height) {
  $bitmap = New-Object System.Drawing.Bitmap $width, $height, ([System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
  $bitmap.SetResolution(72, 72)
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $graphics.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
  $graphics.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
  return @{ Bitmap = $bitmap; Graphics = $graphics }
}

function Fill-Gradient($graphics, [int]$width, [int]$height, $colors) {
  $rect = New-Object System.Drawing.Rectangle 0, 0, $width, $height
  $brush = New-Object System.Drawing.Drawing2D.LinearGradientBrush $rect, $colors[0], $colors[-1], 0
  $blend = New-Object System.Drawing.Drawing2D.ColorBlend
  $blend.Colors = $colors
  $step = 1.0 / ($colors.Length - 1)
  $positions = @()
  for ($i = 0; $i -lt $colors.Length; $i++) { $positions += ($i * $step) }
  $positions[$positions.Length - 1] = 1.0
  $blend.Positions = $positions
  $brush.InterpolationColors = $blend
  $graphics.FillRectangle($brush, $rect)
  $brush.Dispose()
}

function Draw-Cover($graphics, $image, [single]$x, [single]$y, [single]$w, [single]$h, [single]$radius) {
  $path = New-RoundPath $x $y $w $h $radius
  $graphics.SetClip($path)
  $scale = [Math]::Max($w / $image.Width, $h / $image.Height)
  $dw = $image.Width * $scale
  $dh = $image.Height * $scale
  $graphics.DrawImage($image, ($x + ($w - $dw) / 2), ($y + ($h - $dh) / 2), $dw, $dh)
  $graphics.ResetClip()
  $path.Dispose()
}

function Save-Png($bitmap, [string]$path) {
  $bitmap.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
}

$plate = [System.Drawing.Image]::FromFile($platePath)
$indigo = [System.Drawing.Color]::FromArgb(255, 79, 70, 229)
$deep = [System.Drawing.Color]::FromArgb(255, 30, 27, 75)
$night = [System.Drawing.Color]::FromArgb(255, 15, 23, 42)
$soft = [System.Drawing.Color]::FromArgb(255, 238, 242, 255)
$white = [System.Drawing.Color]::White
$ink = [System.Drawing.Color]::FromArgb(255, 15, 23, 42)
$muted = [System.Drawing.Color]::FromArgb(255, 71, 85, 105)

# Header: 3840 x 1646. Safe area 1646 x 661 at (1097, 493).
$header = New-Canvas 3840 1646
Fill-Gradient $header.Graphics 3840 1646 @(
  [System.Drawing.Color]::FromArgb(255, 49, 46, 129),
  $indigo,
  [System.Drawing.Color]::FromArgb(255, 67, 56, 202)
)
Draw-Cover $header.Graphics $plate 2280 173 1320 1300 80
$hg = $header.Graphics
$eyebrow = New-Object System.Drawing.Font 'Segoe UI', 42, ([System.Drawing.FontStyle]::Bold), ([System.Drawing.GraphicsUnit]::Pixel)
$headline = New-Object System.Drawing.Font 'Segoe UI', 118, ([System.Drawing.FontStyle]::Bold), ([System.Drawing.GraphicsUnit]::Pixel)
$whiteBrush = New-Object System.Drawing.SolidBrush $white
$paleBrush = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 224, 231, 255))
$hg.DrawString('CALSNAP AI', $eyebrow, $paleBrush, 1160, 560)
$hg.DrawString('Snap a meal.', $headline, $whiteBrush, 1160, 640)
$hg.DrawString('See the calories.', $headline, $whiteBrush, 1160, 780)
Save-Png $header.Bitmap (Join-Path $outDir 'header-3840x1646.png')
$eyebrow.Dispose(); $headline.Dispose(); $whiteBrush.Dispose(); $paleBrush.Dispose()
$header.Graphics.Dispose(); $header.Bitmap.Dispose()

# Search results: 3840 x 2560 (3:2 max). Safe area 2168 x 1030 at (836, 765).
$search = New-Canvas 3840 2560
Fill-Gradient $search.Graphics 3840 2560 @(
  [System.Drawing.Color]::FromArgb(255, 248, 250, 252),
  $soft,
  [System.Drawing.Color]::FromArgb(255, 224, 231, 255)
)
$sg = $search.Graphics
$card = New-RoundPath 836 765 2168 1030 48
$cardBrush = New-Object System.Drawing.SolidBrush $white
$sg.FillPath($cardBrush, $card)
$card.Dispose(); $cardBrush.Dispose()
Draw-Cover $sg $plate 900 850 860 860 36
$title = New-Object System.Drawing.Font 'Segoe UI', 42, ([System.Drawing.FontStyle]::Bold), ([System.Drawing.GraphicsUnit]::Pixel)
$kcal = New-Object System.Drawing.Font 'Segoe UI', 132, ([System.Drawing.FontStyle]::Bold), ([System.Drawing.GraphicsUnit]::Pixel)
$unit = New-Object System.Drawing.Font 'Segoe UI', 36, ([System.Drawing.FontStyle]::Bold), ([System.Drawing.GraphicsUnit]::Pixel)
$macro = New-Object System.Drawing.Font 'Segoe UI', 36, ([System.Drawing.FontStyle]::Bold), ([System.Drawing.GraphicsUnit]::Pixel)
$inkBrush = New-Object System.Drawing.SolidBrush $ink
$mutedBrush = New-Object System.Drawing.SolidBrush $muted
$indigoBrush = New-Object System.Drawing.SolidBrush $indigo
$sg.DrawString('Salmon grain bowl', $title, $mutedBrush, 1860, 900)
$sg.DrawString('640', $kcal, $inkBrush, 1860, 980)
$sg.DrawString('kcal', $unit, $mutedBrush, 2140, 1060)
$sg.DrawString('42g protein', $macro, $indigoBrush, 1860, 1180)
$sg.DrawString('46g carbs', $macro, $indigoBrush, 1860, 1240)
$sg.DrawString('32g fat', $macro, $indigoBrush, 1860, 1300)
$sg.DrawString('7g fiber', $macro, $indigoBrush, 1860, 1360)
Save-Png $search.Bitmap (Join-Path $outDir 'search-3840x2560.png')
$title.Dispose(); $kcal.Dispose(); $unit.Dispose(); $macro.Dispose()
$inkBrush.Dispose(); $mutedBrush.Dispose(); $indigoBrush.Dispose()
$sg.Dispose(); $search.Bitmap.Dispose()

# Universal: 5244 x 2950. Safe area 1402 x 962 at (1921, 660), above center.
$universal = New-Canvas 5244 2950
Fill-Gradient $universal.Graphics 5244 2950 @(
  $night,
  $deep,
  $indigo
)
$ug = $universal.Graphics
Draw-Cover $ug $plate 3420 760 1500 1500 90
$panel = New-RoundPath 1921 660 1402 962 40
$panelBrush = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 17, 16, 48))
$ug.FillPath($panelBrush, $panel)
$panel.Dispose(); $panelBrush.Dispose()
$uEye = New-Object System.Drawing.Font 'Segoe UI', 36, ([System.Drawing.FontStyle]::Bold), ([System.Drawing.GraphicsUnit]::Pixel)
$uHead = New-Object System.Drawing.Font 'Segoe UI', 92, ([System.Drawing.FontStyle]::Bold), ([System.Drawing.GraphicsUnit]::Pixel)
$uBrush = New-Object System.Drawing.SolidBrush $white
$uPale = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 199, 210, 254))
$ug.DrawString('CALSNAP AI', $uEye, $uPale, 2000, 820)
$ug.DrawString('Snap a meal.', $uHead, $uBrush, 2000, 920)
$ug.DrawString('See the calories.', $uHead, $uBrush, 2000, 1060)
Save-Png $universal.Bitmap (Join-Path $outDir 'universal-5244x2950.png')
$uEye.Dispose(); $uHead.Dispose(); $uBrush.Dispose(); $uPale.Dispose()
$ug.Dispose(); $universal.Bitmap.Dispose()
$plate.Dispose()

foreach ($name in @('header-3840x1646.png', 'search-3840x2560.png', 'universal-5244x2950.png')) {
  $path = Join-Path $outDir $name
  $check = [System.Drawing.Image]::FromFile($path)
  $bytes = (Get-Item $path).Length
  Write-Output "$name $($check.Width)x$($check.Height) $($check.PixelFormat) $bytes"
  $check.Dispose()
}
