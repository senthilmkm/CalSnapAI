Add-Type -AssemblyName System.Drawing

$iconPath = 'C:\Workspaces\CalSnapAI\assets\images\icon.png'
$outDir = 'C:\Workspaces\CalSnapAI\store\retention'
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

function Render-Retention([int]$width, [int]$height, [string]$outPath) {
  $scale = $width / 3840.0
  $bitmap = New-Object System.Drawing.Bitmap $width, $height
  $bitmap.SetResolution(72, 72)
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $graphics.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
  $graphics.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit

  $bounds = New-Object System.Drawing.Rectangle 0, 0, $width, $height
  $background = New-Object System.Drawing.Drawing2D.LinearGradientBrush $bounds, ([System.Drawing.Color]::FromArgb(255, 17, 8, 42)), ([System.Drawing.Color]::FromArgb(255, 46, 32, 122)), 18
  $blend = New-Object System.Drawing.Drawing2D.ColorBlend
  $blend.Colors = @(
    [System.Drawing.Color]::FromArgb(255, 14, 7, 36),
    [System.Drawing.Color]::FromArgb(255, 36, 18, 92),
    [System.Drawing.Color]::FromArgb(255, 24, 42, 112)
  )
  $blend.Positions = @(0.0, 0.55, 1.0)
  $background.InterpolationColors = $blend
  $graphics.FillRectangle($background, $bounds)

  $icon = [System.Drawing.Image]::FromFile($iconPath)
  $iconSize = [int](1080 * $scale)
  $iconX = [int](220 * $scale)
  $iconY = [int](($height - $iconSize) / 2)
  $glowBrush = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(36, 34, 211, 238))
  $glowPad = [int](70 * $scale)
  $graphics.FillEllipse($glowBrush, ($iconX - $glowPad), ($iconY - $glowPad), ($iconSize + ($glowPad * 2)), ($iconSize + ($glowPad * 2)))

  $clip = New-Object System.Drawing.Drawing2D.GraphicsPath
  $radius = [single]($iconSize * 0.2237)
  $diameter = $radius * 2
  $clip.AddArc($iconX, $iconY, $diameter, $diameter, 180, 90)
  $clip.AddArc(($iconX + $iconSize - $diameter), $iconY, $diameter, $diameter, 270, 90)
  $clip.AddArc(($iconX + $iconSize - $diameter), ($iconY + $iconSize - $diameter), $diameter, $diameter, 0, 90)
  $clip.AddArc($iconX, ($iconY + $iconSize - $diameter), $diameter, $diameter, 90, 90)
  $clip.CloseFigure()
  $graphics.SetClip($clip)
  $graphics.DrawImage($icon, $iconX, $iconY, $iconSize, $iconSize)
  $graphics.ResetClip()
  $clip.Dispose()

  $textX = [single](1520 * $scale)
  $maxTextWidth = [single]($width - $textX - (180 * $scale))
  $white = [System.Drawing.Brushes]::White
  $soft = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 214, 225, 255))
  $cyan = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 125, 243, 255))

  $eyebrowFont = New-Object System.Drawing.Font 'Segoe UI', (42 * $scale), ([System.Drawing.FontStyle]::Bold), ([System.Drawing.GraphicsUnit]::Pixel)
  $headlineFont = New-Object System.Drawing.Font 'Segoe UI', (168 * $scale), ([System.Drawing.FontStyle]::Bold), ([System.Drawing.GraphicsUnit]::Pixel)
  $supportFont = New-Object System.Drawing.Font 'Segoe UI', (78 * $scale), ([System.Drawing.FontStyle]::Regular), ([System.Drawing.GraphicsUnit]::Pixel)
  $benefitFont = New-Object System.Drawing.Font 'Segoe UI', (64 * $scale), ([System.Drawing.FontStyle]::Bold), ([System.Drawing.GraphicsUnit]::Pixel)

  $headline = 'Stay on track'
  $support = 'Keep meals, macros, and calorie banking.'
  $benefits = @('AI food logging', 'Macro tracking', 'Calorie banking')

  $headlineSize = $graphics.MeasureString($headline, $headlineFont)
  $supportSize = $graphics.MeasureString($support, $supportFont)
  $benefitHeight = $graphics.MeasureString($benefits[0], $benefitFont).Height
  $blockHeight = (58 * $scale) + (36 * $scale) + $headlineSize.Height + (18 * $scale) + $supportSize.Height + (70 * $scale) + $benefitHeight
  $cursorY = [single](($height - $blockHeight) / 2)

  $graphics.DrawString('CALSNAP AI', $eyebrowFont, $cyan, $textX, $cursorY)
  $cursorY += (58 * $scale) + (36 * $scale)
  $graphics.DrawString($headline, $headlineFont, $white, $textX, $cursorY)
  $cursorY += $headlineSize.Height + (8 * $scale)
  $supportRect = New-Object System.Drawing.RectangleF $textX, $cursorY, $maxTextWidth, (240 * $scale)
  $graphics.DrawString($support, $supportFont, $soft, $supportRect)
  $cursorY += $supportSize.Height + (70 * $scale)
  $benefitX = $textX
  $dot = [int](20 * $scale)
  foreach ($benefit in $benefits) {
    $graphics.FillEllipse($cyan, [int]$benefitX, [int]($cursorY + (24 * $scale)), $dot, $dot)
    $labelX = $benefitX + (40 * $scale)
    $graphics.DrawString($benefit, $benefitFont, $white, $labelX, $cursorY)
    $benefitX = $labelX + $graphics.MeasureString($benefit, $benefitFont).Width + (36 * $scale)
  }

  $bitmap.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)

  $icon.Dispose()
  $eyebrowFont.Dispose()
  $headlineFont.Dispose()
  $supportFont.Dispose()
  $benefitFont.Dispose()
  $background.Dispose()
  $glowBrush.Dispose()
  $soft.Dispose()
  $cyan.Dispose()
  $graphics.Dispose()
  $bitmap.Dispose()
}

Render-Retention 3840 2160 (Join-Path $outDir 'calsnap-retention-3840x2160.png')
Render-Retention 5244 2950 (Join-Path $outDir 'calsnap-retention-5244x2950.png')

foreach ($name in @('calsnap-retention-3840x2160.png', 'calsnap-retention-5244x2950.png')) {
  $path = Join-Path $outDir $name
  $check = [System.Drawing.Image]::FromFile($path)
  $bytes = (Get-Item $path).Length
  Write-Output "$name $($check.Width)x$($check.Height) $bytes"
  $check.Dispose()
}
