Add-Type -AssemblyName System.Drawing

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$app = Split-Path -Parent $root

# One size: 6.5-inch App Store screenshot. 414 x 896 points at 3x.
$script:S = 3
function P([single]$n) { return [single]($n * $script:S) }

function Color([int]$r, [int]$g, [int]$b) {
  return [System.Drawing.Color]::FromArgb(255, $r, $g, $b)
}

$Bg = Color 248 250 252
$White = Color 255 255 255
$Ink = Color 15 23 42
$Muted = Color 100 116 139
$Dim = Color 148 163 184
$Line = Color 226 232 240
$Indigo = Color 79 70 229
$IndigoSoft = Color 238 242 255
$Green = Color 16 185 129
$GreenInk = Color 6 95 70
$Amber = Color 245 158 11
$Violet = Color 139 92 246
$CardLine = Color 203 213 225

function New-Round([single]$x, [single]$y, [single]$w, [single]$h, [single]$r) {
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = [Math]::Max(1, $r * 2)
  $path.AddArc($x, $y, $d, $d, 180, 90)
  $path.AddArc(($x + $w - $d), $y, $d, $d, 270, 90)
  $path.AddArc(($x + $w - $d), ($y + $h - $d), $d, $d, 0, 90)
  $path.AddArc($x, ($y + $h - $d), $d, $d, 90, 90)
  $path.CloseFigure()
  return $path
}

function Fill-Round($g, $color, $x, $y, $w, $h, $r) {
  $brush = New-Object System.Drawing.SolidBrush $color
  $path = New-Round $x $y $w $h $r
  $g.FillPath($brush, $path)
  $path.Dispose()
  $brush.Dispose()
}

function Stroke-Round($g, $color, $x, $y, $w, $h, $r, $thickness) {
  $pen = New-Object System.Drawing.Pen($color, $thickness)
  $path = New-Round $x $y $w $h $r
  $g.DrawPath($pen, $path)
  $path.Dispose()
  $pen.Dispose()
}

function Font([single]$px, [bool]$bold) {
  $style = [System.Drawing.FontStyle]::Regular
  if ($bold) { $style = [System.Drawing.FontStyle]::Bold }
  return New-Object System.Drawing.Font('Segoe UI', $px, $style, [System.Drawing.GraphicsUnit]::Pixel)
}

function Draw-Text($g, $text, $font, $color, $x, $y, $w, $h, $align, $valign) {
  $brush = New-Object System.Drawing.SolidBrush $color
  $fmt = New-Object System.Drawing.StringFormat
  $fmt.Alignment = $align
  $fmt.LineAlignment = $valign
  $fmt.Trimming = [System.Drawing.StringTrimming]::EllipsisCharacter
  $rect = New-Object System.Drawing.RectangleF($x, $y, $w, $h)
  $g.DrawString($text, $font, $brush, $rect, $fmt)
  $fmt.Dispose()
  $brush.Dispose()
}

function Draw-ImageContain($g, $img, $x, $y, $w, $h) {
  $scale = [Math]::Min($w / $img.Width, $h / $img.Height)
  $dw = $img.Width * $scale
  $dh = $img.Height * $scale
  $g.DrawImage($img, ($x + ($w - $dw) / 2), ($y + ($h - $dh) / 2), $dw, $dh)
}

function Draw-ImageCover($g, $img, $x, $y, $w, $h, $r) {
  $scale = [Math]::Max($w / $img.Width, $h / $img.Height)
  $dw = $img.Width * $scale
  $dh = $img.Height * $scale
  $state = $g.Save()
  $path = New-Round $x $y $w $h $r
  $g.SetClip($path)
  $g.DrawImage($img, ($x + ($w - $dw) / 2), ($y + ($h - $dh) / 2), $dw, $dh)
  $g.Restore($state)
  $path.Dispose()
}

function Draw-Camera($g, $color, $x, $y, $w, $h) {
  $pen = New-Object System.Drawing.Pen($color, [Math]::Max((P 1.6), ($w * 0.08)))
  $pen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $pen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
  $body = New-Round ($x + $w * 0.08) ($y + $h * 0.34) ($w * 0.84) ($h * 0.5) ($h * 0.12)
  $g.DrawPath($pen, $body)
  $body.Dispose()
  $g.DrawEllipse($pen, ($x + $w * 0.34), ($y + $h * 0.44), ($w * 0.32), ($h * 0.3))
  $g.DrawLine($pen, ($x + $w * 0.28), ($y + $h * 0.34), ($x + $w * 0.4), ($y + $h * 0.18))
  $g.DrawLine($pen, ($x + $w * 0.4), ($y + $h * 0.18), ($x + $w * 0.62), ($y + $h * 0.18))
  $g.DrawLine($pen, ($x + $w * 0.62), ($y + $h * 0.18), ($x + $w * 0.72), ($y + $h * 0.34))
  $pen.Dispose()
}

function Draw-Chevron($g, $color, $x, $y, $s, [bool]$left) {
  $pen = New-Object System.Drawing.Pen($color, [Math]::Max(2, $s * 0.16))
  $pen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $pen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
  if ($left) {
    $g.DrawLine($pen, ($x + $s * 0.62), ($y + $s * 0.22), ($x + $s * 0.34), ($y + $s * 0.5))
    $g.DrawLine($pen, ($x + $s * 0.34), ($y + $s * 0.5), ($x + $s * 0.62), ($y + $s * 0.78))
  } else {
    $g.DrawLine($pen, ($x + $s * 0.38), ($y + $s * 0.22), ($x + $s * 0.66), ($y + $s * 0.5))
    $g.DrawLine($pen, ($x + $s * 0.66), ($y + $s * 0.5), ($x + $s * 0.38), ($y + $s * 0.78))
  }
  $pen.Dispose()
}

function Draw-Status($g) {
  $time = Font (P 16) $true
  Draw-Text $g '9:41' $time $Ink (P 22) (P 14) (P 70) (P 22) Near Center
  $time.Dispose()
  $sig = Font (P 13) $true
  Draw-Text $g '5G' $sig $Ink (P 300) (P 14) (P 36) (P 22) Far Center
  $sig.Dispose()
  $pen = New-Object System.Drawing.Pen($Ink, (P 1.6))
  $g.DrawRectangle($pen, (P 346), (P 16), (P 24), (P 12))
  $pen.Dispose()
  $fill = New-Object System.Drawing.SolidBrush $Ink
  $g.FillRectangle($fill, (P 348), (P 18), (P 16), (P 8))
  $fill.Dispose()
  Fill-Round $g (Color 15 23 42) (P 147) (P 8) (P 120) (P 28) (P 14)
}

function Draw-Tabs($g, $active) {
  $barY = P 790
  $g.FillRectangle((New-Object System.Drawing.SolidBrush $White), 0, $barY, (P 414), (P 106))
  $pen = New-Object System.Drawing.Pen($Line, (P 1))
  $g.DrawLine($pen, 0, $barY, (P 414), $barY)
  $pen.Dispose()
  $tabs = @('Today', 'Snap & Log', 'Insights', 'Settings')
  $tabW = P 103.5
  for ($i = 0; $i -lt 4; $i++) {
    $col = $Dim
    if ($tabs[$i] -eq $active) { $col = $Indigo }
    if ($i -eq 1) {
      Fill-Round $g $Indigo ((P 155.25) - (P 24)) ($barY - (P 14)) (P 48) (P 48) (P 24)
      Draw-Camera $g $White ((P 155.25) - (P 12)) ($barY - (P 2)) (P 24) (P 24)
    } else {
      $dot = New-Object System.Drawing.SolidBrush $col
      $g.FillEllipse($dot, ($i * $tabW + $tabW / 2 - (P 4)), ($barY + (P 16)), (P 8), (P 8))
      $dot.Dispose()
    }
    $label = Font (P 11) $true
    Draw-Text $g $tabs[$i] $label $col ($i * $tabW) ($barY + (P 52)) $tabW (P 16) Center Center
    $label.Dispose()
  }
  Fill-Round $g (Color 15 23 42) (P 140) (P 876) (P 134) (P 5) (P 3)
}

function Draw-Ring($g, $cx, $cy, $size) {
  $tracks = @(
    @{ R = 0.46; Track = (Color 224 231 255); Ink = $Indigo; Sweep = 204 },
    @{ R = 0.34; Track = (Color 209 250 229); Ink = $Green; Sweep = 211 },
    @{ R = 0.22; Track = (Color 254 243 199); Ink = $Amber; Sweep = 164 }
  )
  foreach ($ring in $tracks) {
    $d = $size * $ring.R * 2
    $x = $cx - $d / 2
    $y = $cy - $d / 2
    $thick = P 8
    $trackPen = New-Object System.Drawing.Pen($ring.Track, $thick)
    $g.DrawEllipse($trackPen, $x, $y, $d, $d)
    $trackPen.Dispose()
    $pen = New-Object System.Drawing.Pen($ring.Ink, $thick)
    $pen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $pen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
    $g.DrawArc($pen, $x, $y, $d, $d, -90, $ring.Sweep)
    $pen.Dispose()
  }
  $num = Font (P 28) $true
  Draw-Text $g '780' $num $Ink ($cx - (P 50)) ($cy - (P 22)) (P 100) (P 32) Center Center
  $num.Dispose()
  $lab = Font (P 12) $true
  Draw-Text $g 'kcal left' $lab $Muted ($cx - (P 50)) ($cy + (P 8)) (P 100) (P 16) Center Center
  $lab.Dispose()
}

function Draw-Today($g) {
  $g.Clear($Bg)
  Draw-Status $g
  $greet = Font (P 14) $false
  Draw-Text $g 'Good Morning' $greet $Muted (P 20) (P 52) (P 220) (P 18) Near Center
  $greet.Dispose()
  $title = Font (P 26) $true
  Draw-Text $g "Today's Nutrition" $title $Ink (P 20) (P 70) (P 250) (P 32) Near Center
  $title.Dispose()
  Fill-Round $g (Color 255 247 237) (P 268) (P 72) (P 126) (P 28) (P 14)
  $streak = Font (P 12) $true
  Draw-Text $g '12d Streak' $streak (Color 234 88 12) (P 268) (P 72) (P 126) (P 28) Center Center
  $streak.Dispose()

  Fill-Round $g $White (P 20) (P 114) (P 374) (P 36) (P 12)
  Stroke-Round $g $CardLine (P 20) (P 114) (P 374) (P 36) (P 12) (P 1.5)
  $goal = Font (P 13) $true
  Draw-Text $g 'Goal: 155 lbs' $goal $Ink (P 32) (P 114) (P 180) (P 36) Near Center
  $goal.Dispose()
  Fill-Round $g (Color 236 253 245) (P 250) (P 120) (P 132) (P 24) (P 8)
  $date = Font (P 11) $true
  Draw-Text $g 'Jun 6, 2027' $date $GreenInk (P 250) (P 120) (P 132) (P 24) Center Center
  $date.Dispose()

  Fill-Round $g $White (P 20) (P 158) (P 374) (P 48) (P 14)
  Stroke-Round $g $Line (P 20) (P 158) (P 374) (P 48) (P 14) (P 1)
  Fill-Round $g $IndigoSoft (P 28) (P 168) (P 28) (P 28) (P 8)
  Fill-Round $g $IndigoSoft (P 168) (P 168) (P 28) (P 28) (P 8)
  Draw-Chevron $g $Indigo (P 28) (P 168) (P 28) $true
  Draw-Chevron $g $Indigo (P 168) (P 168) (P 28) $false
  $today = Font (P 14) $true
  Draw-Text $g 'Today' $today $Ink (P 60) (P 158) (P 104) (P 48) Center Center
  $today.Dispose()
  $pen = New-Object System.Drawing.Pen($Line, (P 1))
  $g.DrawLine($pen, (P 210), (P 168), (P 210), (P 196))
  $pen.Dispose()
  $mini = Font (P 10) $true
  $miniVal = Font (P 13) $true
  Draw-Text $g 'Water' $mini $Muted (P 214) (P 162) (P 70) (P 16) Center Center
  Draw-Text $g '750' $miniVal $Ink (P 214) (P 176) (P 70) (P 18) Center Center
  Draw-Text $g 'lb' $mini $Muted (P 292) (P 162) (P 80) (P 16) Center Center
  Draw-Text $g '174.2' $miniVal $Ink (P 292) (P 176) (P 80) (P 18) Center Center
  $mini.Dispose(); $miniVal.Dispose()

  Fill-Round $g $White (P 20) (P 214) (P 374) (P 236) (P 22)
  Stroke-Round $g $CardLine (P 20) (P 214) (P 374) (P 236) (P 22) (P 1.5)
  Draw-Ring $g (P 207) (P 308) (P 148)
  $bank = Font (P 11) $true
  Draw-Text $g '+420 kcal unused from the last 6 days' $bank $Indigo (P 32) (P 386) (P 350) (P 16) Center Center
  $bank.Dispose()
  $pLab = Font (P 10) $false
  $pVal = Font (P 11) $true
  $pills = @(
    @{ N = 'Protein'; V = '74/126g'; C = $Green },
    @{ N = 'Carbs'; V = '82/180g'; C = $Amber },
    @{ N = 'Fat'; V = '44/64g'; C = $Violet },
    @{ N = 'Fiber'; V = '11g'; C = (Color 15 118 110) }
  )
  for ($i = 0; $i -lt 4; $i++) {
    $x = (P 28) + ($i * (P 92))
    $dot = New-Object System.Drawing.SolidBrush $pills[$i].C
    $g.FillEllipse($dot, ($x + (P 40)), (P 408), (P 6), (P 6))
    $dot.Dispose()
    Draw-Text $g $pills[$i].N $pLab $Muted $x (P 416) (P 88) (P 14) Center Center
    Draw-Text $g $pills[$i].V $pVal $Ink $x (P 428) (P 88) (P 16) Center Center
  }
  $pLab.Dispose(); $pVal.Dispose()

  $more = Font (P 13) $false
  Draw-Text $g 'Staples, Quick Add, fasting' $more $Muted (P 20) (P 456) (P 374) (P 20) Center Center
  $more.Dispose()
  $div = New-Object System.Drawing.Pen($CardLine, (P 1.5))
  $g.DrawLine($div, (P 20), (P 484), (P 394), (P 484))
  $div.Dispose()

  $sec = Font (P 16) $true
  Draw-Text $g "Today's Meals (2)" $sec $Ink (P 20) (P 492) (P 250) (P 22) Near Center
  $sec.Dispose()
  $cat = Font (P 14) $true
  Draw-Text $g 'Breakfast' $cat $Ink (P 20) (P 518) (P 200) (P 18) Near Center
  Draw-Text $g '380 kcal' $cat $Indigo (P 220) (P 518) (P 174) (P 18) Far Center
  $cat.Dispose()
  Fill-Round $g $White (P 20) (P 540) (P 374) (P 48) (P 12)
  Stroke-Round $g $Line (P 20) (P 540) (P 374) (P 48) (P 12) (P 1)
  Fill-Round $g $IndigoSoft (P 30) (P 548) (P 32) (P 32) (P 8)
  Fill-Round $g (Color 255 255 255) (P 36) (P 556) (P 20) (P 16) (P 8)
  $meal = Font (P 14) $true
  Draw-Text $g 'Greek yogurt bowl   8:12 AM' $meal $Ink (P 70) (P 540) (P 240) (P 48) Near Center
  $meal.Dispose()
  $kcal = Font (P 15) $true
  Draw-Text $g '380' $kcal $Indigo (P 310) (P 540) (P 74) (P 48) Far Center
  $kcal.Dispose()

  $cat = Font (P 14) $true
  Draw-Text $g 'Lunch' $cat $Ink (P 20) (P 598) (P 200) (P 18) Near Center
  Draw-Text $g '640 kcal' $cat $Indigo (P 220) (P 598) (P 174) (P 18) Far Center
  $cat.Dispose()
  Fill-Round $g $White (P 20) (P 620) (P 374) (P 48) (P 12)
  Stroke-Round $g $Line (P 20) (P 620) (P 374) (P 48) (P 12) (P 1)
  if ($script:Plate) {
    Draw-ImageCover $g $script:Plate (P 30) (P 628) (P 32) (P 32) (P 8)
  }
  $meal = Font (P 14) $true
  Draw-Text $g 'Salmon grain bowl   12:40 PM' $meal $Ink (P 70) (P 620) (P 240) (P 48) Near Center
  $meal.Dispose()
  $kcal = Font (P 15) $true
  Draw-Text $g '640' $kcal $Indigo (P 310) (P 620) (P 74) (P 48) Far Center
  $kcal.Dispose()
  Draw-Tabs $g 'Today'
}

function Draw-Snap($g) {
  $g.Clear($Bg)
  Draw-Status $g
  $title = Font (P 28) $true
  Draw-Text $g 'Snap & Log' $title $Ink (P 20) (P 52) (P 230) (P 36) Near Center
  $title.Dispose()
  Fill-Round $g (Color 236 253 245) (P 250) (P 56) (P 144) (P 28) (P 10)
  $badge = Font (P 11) $true
  Draw-Text $g 'PRO UNLIMITED' $badge $GreenInk (P 250) (P 56) (P 144) (P 28) Center Center
  $badge.Dispose()

  Fill-Round $g (Color 15 23 42) (P 20) (P 104) (P 374) (P 280) (P 24)
  $box = New-Object System.Drawing.Pen($White, (P 3))
  $g.DrawLine($box, (P 70), (P 150), (P 70), (P 178))
  $g.DrawLine($box, (P 70), (P 150), (P 98), (P 150))
  $g.DrawLine($box, (P 344), (P 150), (P 344), (P 178))
  $g.DrawLine($box, (P 316), (P 150), (P 344), (P 150))
  $g.DrawLine($box, (P 70), (P 310), (P 70), (P 338))
  $g.DrawLine($box, (P 70), (P 338), (P 98), (P 338))
  $g.DrawLine($box, (P 344), (P 310), (P 344), (P 338))
  $g.DrawLine($box, (P 316), (P 338), (P 344), (P 338))
  $box.Dispose()
  Fill-Round $g $Indigo (P 183) (P 196) (P 48) (P 48) (P 24)
  Draw-Camera $g $White (P 195) (P 206) (P 24) (P 24)
  $h = Font (P 16) $true
  Draw-Text $g 'Tap Frame to Take Photo' $h $White (P 40) (P 256) (P 334) (P 24) Center Center
  $h.Dispose()
  $s = Font (P 13) $false
  Draw-Text $g 'Align food plate & snap instantly' $s (Color 203 213 225) (P 40) (P 280) (P 334) (P 20) Center Center
  $s.Dispose()

  Fill-Round $g $White (P 20) (P 400) (P 180) (P 48) (P 14)
  Stroke-Round $g $Line (P 20) (P 400) (P 180) (P 48) (P 14) (P 1)
  Fill-Round $g $IndigoSoft (P 208) (P 400) (P 186) (P 48) (P 14)
  Stroke-Round $g (Color 199 210 254) (P 208) (P 400) (P 186) (P 48) (P 14) (P 1)
  $btn = Font (P 14) $true
  Draw-Text $g 'Photo Library' $btn (Color 71 85 105) (P 20) (P 400) (P 180) (P 48) Center Center
  Draw-Text $g 'Scan Barcode' $btn $Indigo (P 208) (P 400) (P 186) (P 48) Center Center
  $btn.Dispose()
  $note = Font (P 14) $false
  Draw-Text $g 'Add a note' $note $Muted (P 20) (P 458) (P 374) (P 24) Center Center
  $note.Dispose()
  Draw-Tabs $g 'Snap & Log'
}

function Draw-MealSaved($g) {
  $g.Clear($Bg)
  Draw-Status $g
  $title = Font (P 28) $true
  Draw-Text $g 'Snap & Log' $title $Ink (P 20) (P 52) (P 230) (P 36) Near Center
  $title.Dispose()
  Fill-Round $g (Color 236 253 245) (P 250) (P 56) (P 144) (P 28) (P 10)
  $badge = Font (P 11) $true
  Draw-Text $g 'PRO UNLIMITED' $badge $GreenInk (P 250) (P 56) (P 144) (P 28) Center Center
  $badge.Dispose()

  Fill-Round $g (Color 15 23 42) (P 20) (P 100) (P 374) (P 250) (P 24)
  if ($script:Plate) {
    $state = $g.Save()
    $clip = New-Round (P 20) (P 100) (P 374) (P 250) (P 24)
    $g.SetClip($clip)
    Draw-ImageContain $g $script:Plate (P 20) (P 100) (P 374) (P 188)
    $g.Restore($state)
    $clip.Dispose()
  }
  $g.FillRectangle((New-Object System.Drawing.SolidBrush (Color 15 23 42)), (P 21), (P 288), (P 372), (P 61))
  $big = Font (P 28) $true
  Draw-Text $g '640' $big $White (P 36) (P 292) (P 80) (P 32) Near Center
  $big.Dispose()
  $unit = Font (P 12) $true
  Draw-Text $g 'kcal' $unit (Color 203 213 225) (P 36) (P 322) (P 80) (P 16) Near Center
  $unit.Dispose()
  $m = Font (P 13) $true
  Draw-Text $g '42g' $m $White (P 140) (P 300) (P 70) (P 18) Center Center
  Draw-Text $g '46g' $m $White (P 214) (P 300) (P 70) (P 18) Center Center
  Draw-Text $g '32g' $m $White (P 288) (P 300) (P 70) (P 18) Center Center
  $m.Dispose()
  $ml = Font (P 11) $false
  Draw-Text $g 'Protein' $ml $Dim (P 140) (P 318) (P 70) (P 16) Center Center
  Draw-Text $g 'Carbs' $ml $Dim (P 214) (P 318) (P 70) (P 16) Center Center
  Draw-Text $g 'Fat' $ml $Dim (P 288) (P 318) (P 70) (P 16) Center Center
  $ml.Dispose()

  Fill-Round $g (Color 236 253 245) (P 20) (P 362) (P 148) (P 24) (P 8)
  $saved = Font (P 12) $true
  Draw-Text $g 'Saved to Lunch' $saved (Color 5 150 105) (P 20) (P 362) (P 148) (P 24) Center Center
  $saved.Dispose()
  $dish = Font (P 22) $true
  Draw-Text $g 'Salmon grain bowl' $dish $Ink (P 20) (P 392) (P 374) (P 30) Near Center
  $dish.Dispose()
  $note = Font (P 13) $false
  Draw-Text $g 'Note: cooked in olive oil' $note (Color 4 120 87) (P 20) (P 422) (P 374) (P 20) Near Center
  $note.Dispose()
  $fiber = Font (P 13) $true
  Draw-Text $g 'Fiber 7g' $fiber (Color 15 118 110) (P 20) (P 444) (P 120) (P 18) Near Center
  $fiber.Dispose()

  $cook = Font (P 14) $true
  Draw-Text $g 'How it was cooked' $cook $Ink (P 20) (P 474) (P 220) (P 22) Near Center
  Draw-Text $g 'Hide' $cook $Indigo (P 250) (P 474) (P 144) (P 22) Far Center
  $cook.Dispose()
  $pills = @('Raw / Fresh', 'Light Cooked', 'Homestyle')
  $subs = @('0g', '+5g', '+15g')
  for ($i = 0; $i -lt 3; $i++) {
    $x = (P 20) + ($i * (P 128))
    $on = $i -eq 1
    $bg = $White
    $fg = $Ink
    if ($on) { $bg = $Indigo; $fg = $White }
    Fill-Round $g $bg $x (P 502) (P 120) (P 52) (P 12)
    if (-not $on) { Stroke-Round $g $Line $x (P 502) (P 120) (P 52) (P 12) (P 1) }
    $t = Font (P 12) $true
    Draw-Text $g $pills[$i] $t $fg $x (P 506) (P 120) (P 24) Center Center
    Draw-Text $g $subs[$i] $t $fg $x (P 526) (P 120) (P 20) Center Center
    $t.Dispose()
  }
  $port = Font (P 13) $true
  Draw-Text $g 'Whole Plate' $port $Indigo (P 20) (P 566) (P 374) (P 22) Center Center
  $port.Dispose()
  Draw-Tabs $g 'Snap & Log'
}

function Draw-MealDetail($g) {
  $g.Clear((Color 15 23 42))
  Fill-Round $g (Color 30 41 59) (P 16) (P 54) (P 36) (P 36) (P 18)
  $xpen = New-Object System.Drawing.Pen($White, (P 2))
  $g.DrawLine($xpen, (P 27), (P 65), (P 41), (P 79))
  $g.DrawLine($xpen, (P 41), (P 65), (P 27), (P 79))
  $xpen.Dispose()
  $head = Font (P 16) $true
  Draw-Text $g 'Salmon grain bowl' $head $White (P 60) (P 54) (P 294) (P 36) Center Center
  $head.Dispose()
  Fill-Round $g (Color 30 41 59) (P 362) (P 54) (P 36) (P 36) (P 18)
  $trash = New-Object System.Drawing.Pen((Color 252 165 165), (P 1.6))
  $g.DrawLine($trash, (P 370), (P 66), (P 390), (P 66))
  $g.DrawLine($trash, (P 376), (P 66), (P 378), (P 62))
  $g.DrawLine($trash, (P 378), (P 62), (P 384), (P 62))
  $g.DrawLine($trash, (P 384), (P 62), (P 386), (P 66))
  $g.DrawLine($trash, (P 372), (P 68), (P 374), (P 82))
  $g.DrawLine($trash, (P 388), (P 68), (P 386), (P 82))
  $g.DrawLine($trash, (P 374), (P 82), (P 386), (P 82))
  $trash.Dispose()
  if ($script:Plate) { Draw-ImageContain $g $script:Plate 0 (P 104) (P 414) (P 230) }
  $g.FillRectangle((New-Object System.Drawing.SolidBrush $Bg), 0, (P 334), (P 414), (P 562))
  Fill-Round $g $IndigoSoft (P 20) (P 350) (P 72) (P 24) (P 8)
  $badge = Font (P 12) $true
  Draw-Text $g 'Lunch' $badge $Indigo (P 20) (P 350) (P 72) (P 24) Center Center
  $badge.Dispose()
  $time = Font (P 13) $true
  Draw-Text $g 'Dec 6, 12:40 PM' $time $Muted (P 100) (P 350) (P 200) (P 24) Near Center
  $time.Dispose()
  Fill-Round $g $IndigoSoft (P 20) (P 386) (P 374) (P 56) (P 14)
  Stroke-Round $g (Color 199 210 254) (P 20) (P 386) (P 374) (P 56) (P 14) (P 1)
  $noteT = Font (P 12) $true
  Draw-Text $g 'Your note' $noteT $Indigo (P 32) (P 390) (P 340) (P 16) Near Center
  $noteT.Dispose()
  $note = Font (P 13) $false
  Draw-Text $g '"cooked in olive oil"' $note (Color 51 65 85) (P 32) (P 408) (P 340) (P 22) Near Center
  $note.Dispose()
  Fill-Round $g (Color 255 247 237) (P 20) (P 454) (P 374) (P 64) (P 16)
  $cals = Font (P 26) $true
  Draw-Text $g '640 kcal' $cals (Color 249 115 22) (P 36) (P 458) (P 200) (P 32) Near Center
  $cals.Dispose()
  $sub = Font (P 12) $true
  Draw-Text $g 'Total Energy  ·  1.0x portion' $sub (Color 154 52 18) (P 36) (P 490) (P 300) (P 18) Near Center
  $sub.Dispose()
  $macros = @(
    @{ N = 'Protein'; V = '42.0g'; Bg = (Color 238 242 255); Fg = $Indigo },
    @{ N = 'Carbs'; V = '46.0g'; Bg = (Color 255 247 237); Fg = (Color 249 115 22) },
    @{ N = 'Fat'; V = '32.0g'; Bg = (Color 255 251 235); Fg = (Color 217 119 6) },
    @{ N = 'Fiber'; V = '7.0g'; Bg = (Color 240 253 250); Fg = (Color 15 118 110) }
  )
  for ($i = 0; $i -lt 4; $i++) {
    $x = (P 20) + (($i % 2) * (P 192))
    $y = (P 532) + ([Math]::Floor($i / 2) * (P 72))
    Fill-Round $g $macros[$i].Bg $x $y (P 182) (P 64) (P 14)
    $v = Font (P 17) $true
    Draw-Text $g $macros[$i].V $v $macros[$i].Fg $x ($y + (P 8)) (P 182) (P 26) Center Center
    $v.Dispose()
    $n = Font (P 11) $false
    Draw-Text $g $macros[$i].N $n $Muted $x ($y + (P 34)) (P 182) (P 18) Center Center
    $n.Dispose()
  }
  $oil = Font (P 14) $true
  Draw-Text $g 'Cooking oil' $oil $Ink (P 20) (P 684) (P 200) (P 20) Near Center
  $oil.Dispose()
  $opts = @('None', 'Light', 'Medium', 'Heavy')
  for ($i = 0; $i -lt 4; $i++) {
    $x = (P 20) + ($i * (P 96))
    $on = $i -eq 1
    if ($on) { Fill-Round $g $Indigo $x (P 710) (P 90) (P 36) (P 10) }
    else {
      Fill-Round $g $White $x (P 710) (P 90) (P 36) (P 10)
      Stroke-Round $g $Line $x (P 710) (P 90) (P 36) (P 10) (P 1)
    }
    $fg = $Ink
    if ($on) { $fg = $White }
    $t = Font (P 12) $true
    Draw-Text $g $opts[$i] $t $fg $x (P 710) (P 90) (P 36) Center Center
    $t.Dispose()
  }
  Fill-Round $g (Color 15 23 42) (P 140) (P 876) (P 134) (P 5) (P 3)
}

function Draw-Insights($g) {
  $g.Clear($Bg)
  Draw-Status $g
  $title = Font (P 26) $true
  Draw-Text $g 'Insights & Trends' $title $Ink (P 20) (P 52) (P 374) (P 32) Near Center
  $title.Dispose()
  $sub = Font (P 13) $false
  Draw-Text $g 'Your nutrition trends at a glance, plus weight progress and streak.' $sub $Muted (P 20) (P 86) (P 374) (P 36) Near Near
  $sub.Dispose()

  Fill-Round $g $White (P 20) (P 128) (P 374) (P 228) (P 18)
  Stroke-Round $g $Line (P 20) (P 128) (P 374) (P 228) (P 18) (P 1)
  $out = Font (P 14) $true
  Draw-Text $g 'Weekly Transformation Outlook' $out $Ink (P 32) (P 140) (P 240) (P 36) Near Center
  $out.Dispose()
  Fill-Round $g (Color 220 252 231) (P 268) (P 146) (P 110) (P 26) (P 8)
  $badge = Font (P 11) $true
  Draw-Text $g 'On Track' $badge (Color 22 101 52) (P 268) (P 146) (P 110) (P 26) Center Center
  $badge.Dispose()
  $lab = Font (P 11) $false
  $val = Font (P 18) $true
  $small = Font (P 11) $true
  Draw-Text $g 'Weekly Energy Pace' $lab $Muted (P 32) (P 186) (P 160) (P 16) Center Center
  Draw-Text $g '-2100 kcal' $val $Ink (P 32) (P 204) (P 160) (P 26) Center Center
  Draw-Text $g '~0.6 lbs fat loss/wk' $small $GreenInk (P 32) (P 230) (P 160) (P 18) Center Center
  Draw-Text $g 'Diet Quality Score' $lab $Muted (P 214) (P 186) (P 160) (P 16) Center Center
  Draw-Text $g '82/100' $val (Color 5 150 105) (P 214) (P 204) (P 160) (P 26) Center Center
  Draw-Text $g 'Good' $small (Color 5 150 105) (P 214) (P 230) (P 160) (P 18) Center Center
  $lab.Dispose(); $val.Dispose(); $small.Dispose()
  $story = Font (P 12) $false
  Draw-Text $g 'The last 7 logged days are 2100 kcal under your target. At that pace, 7 days would be about 0.6 lbs.' $story (Color 51 65 85) (P 32) (P 256) (P 350) (P 48) Center Near
  $story.Dispose()
  Fill-Round $g $IndigoSoft (P 48) (P 312) (P 318) (P 28) (P 10)
  $bank = Font (P 11) $true
  Draw-Text $g '+420 kcal unused from the last 6 days' $bank $Indigo (P 48) (P 312) (P 318) (P 28) Center Center
  $bank.Dispose()

  $banners = @(
    @{ N = '12'; L = 'Day Streak'; Bg = (Color 255 247 237); Fg = (Color 249 115 22) },
    @{ N = '14'; L = '7D Meals'; Bg = $IndigoSoft; Fg = $Indigo },
    @{ N = '750'; L = 'Avg kcal/Meal'; Bg = (Color 240 253 244); Fg = $Green }
  )
  for ($i = 0; $i -lt 3; $i++) {
    $x = (P 20) + ($i * (P 128))
    Fill-Round $g $banners[$i].Bg $x (P 368) (P 120) (P 72) (P 14)
    $n = Font (P 20) $true
    Draw-Text $g $banners[$i].N $n $banners[$i].Fg $x (P 374) (P 120) (P 24) Center Center
    $n.Dispose()
    $l = Font (P 11) $true
    Draw-Text $g $banners[$i].L $l $Muted $x (P 402) (P 120) (P 18) Center Center
    $l.Dispose()
  }

  Fill-Round $g $White (P 20) (P 452) (P 374) (P 250) (P 18)
  Stroke-Round $g $Line (P 20) (P 452) (P 374) (P 250) (P 18) (P 1)
  $chart = Font (P 15) $true
  Draw-Text $g 'Calorie Intake Chart' $chart $Ink (P 32) (P 464) (P 220) (P 22) Near Center
  $chart.Dispose()
  $target = Font (P 12) $false
  Draw-Text $g 'Target: 1800 kcal/day' $target $Muted (P 32) (P 486) (P 200) (P 16) Near Center
  $target.Dispose()
  $ranges = @('7D', '14D', '30D')
  for ($i = 0; $i -lt 3; $i++) {
    $x = (P 250) + ($i * (P 44))
    if ($i -eq 0) { Fill-Round $g $Indigo $x (P 468) (P 40) (P 26) (P 8) }
    $fg = $Muted
    if ($i -eq 0) { $fg = $White }
    $rt = Font (P 11) $true
    Draw-Text $g $ranges[$i] $rt $fg $x (P 468) (P 40) (P 26) Center Center
    $rt.Dispose()
  }
  $days = @('M', 'T', 'W', 'T', 'F', 'S', 'S')
  $vals = @(1620, 1540, 1600, 1520, 1680, 1520, 1020)
  $max = 1800
  for ($i = 0; $i -lt 7; $i++) {
    $x = (P 40) + ($i * (P 50))
    $h = [single](96 * ($vals[$i] / $max))
    $y = (P 640) - (P $h)
    Fill-Round $g $Indigo $x $y (P 28) (P $h) (P 6)
    $dl = Font (P 11) $true
    Draw-Text $g $days[$i] $dl $Muted $x (P 646) (P 28) (P 16) Center Center
    $dl.Dispose()
  }
  Draw-Tabs $g 'Insights'
}

function Draw-Barcode($g) {
  $g.Clear($Bg)
  Draw-Status $g
  $xpen = New-Object System.Drawing.Pen($Muted, (P 2))
  $g.DrawLine($xpen, (P 28), (P 58), (P 42), (P 72))
  $g.DrawLine($xpen, (P 42), (P 58), (P 28), (P 72))
  $xpen.Dispose()
  Fill-Round $g (Color 224 242 254) (P 20) (P 96) (P 250) (P 28) (P 8)
  $badge = Font (P 11) $true
  Draw-Text $g 'OpenFoodFacts Public Database' $badge (Color 2 132 199) (P 20) (P 96) (P 250) (P 28) Center Center
  $badge.Dispose()
  $again = Font (P 12) $true
  Draw-Text $g 'Scan again' $again $Indigo (P 280) (P 96) (P 114) (P 28) Far Center
  $again.Dispose()
  Fill-Round $g $IndigoSoft (P 20) (P 140) (P 72) (P 72) (P 14)
  $bars = New-Object System.Drawing.SolidBrush $Indigo
  $g.FillRectangle($bars, (P 36), (P 158), (P 4), (P 36))
  $g.FillRectangle($bars, (P 44), (P 164), (P 3), (P 30))
  $g.FillRectangle($bars, (P 51), (P 156), (P 5), (P 38))
  $g.FillRectangle($bars, (P 60), (P 166), (P 3), (P 28))
  $g.FillRectangle($bars, (P 67), (P 160), (P 4), (P 34))
  $bars.Dispose()
  $brand = Font (P 12) $true
  Draw-Text $g 'Pantry' $brand $Muted (P 104) (P 146) (P 270) (P 16) Near Center
  $brand.Dispose()
  $name = Font (P 18) $true
  Draw-Text $g 'Rolled Oats' $name $Ink (P 104) (P 164) (P 270) (P 24) Near Center
  $name.Dispose()
  $meta = Font (P 12) $false
  Draw-Text $g 'Serving: 40 g' $meta $Muted (P 104) (P 190) (P 270) (P 16) Near Center
  Draw-Text $g 'UPC/EAN: 085239510014' $meta $Dim (P 104) (P 206) (P 270) (P 16) Near Center
  $meta.Dispose()

  Fill-Round $g $White (P 20) (P 230) (P 374) (P 168) (P 16)
  Stroke-Round $g $Line (P 20) (P 230) (P 374) (P 168) (P 16) (P 1)
  $cal = Font (P 36) $true
  Draw-Text $g '155' $cal $Ink (P 20) (P 242) (P 300) (P 44) Center Center
  $cal.Dispose()
  $unit = Font (P 16) $true
  Draw-Text $g 'kcal' $unit $Muted (P 250) (P 252) (P 80) (P 28) Near Center
  $unit.Dispose()
  $sub = Font (P 12) $false
  Draw-Text $g 'Per Serving (Tap to edit)' $sub $Muted (P 20) (P 286) (P 374) (P 18) Center Center
  $sub.Dispose()
  $cols = @(
    @{ N = 'Protein'; V = '5g'; C = $Green },
    @{ N = 'Carbs'; V = '27g'; C = $Amber },
    @{ N = 'Fat'; V = '3g'; C = (Color 239 68 68) }
  )
  for ($i = 0; $i -lt 3; $i++) {
    $x = (P 36) + ($i * (P 118))
    $dot = New-Object System.Drawing.SolidBrush $cols[$i].C
    $g.FillEllipse($dot, ($x + (P 48)), (P 312), (P 8), (P 8))
    $dot.Dispose()
    $n = Font (P 12) $false
    Draw-Text $g $cols[$i].N $n $Muted $x (P 324) (P 104) (P 16) Center Center
    $n.Dispose()
    $v = Font (P 16) $true
    Draw-Text $g $cols[$i].V $v $Ink $x (P 342) (P 104) (P 22) Center Center
    $v.Dispose()
  }
  $fiber = Font (P 13) $true
  Draw-Text $g 'Fiber 4g' $fiber (Color 15 118 110) (P 20) (P 372) (P 374) (P 18) Center Center
  $fiber.Dispose()
  Fill-Round $g $Indigo (P 20) (P 418) (P 374) (P 52) (P 14)
  $btn = Font (P 16) $true
  Draw-Text $g 'Add to Today' $btn $White (P 20) (P 418) (P 374) (P 52) Center Center
  $btn.Dispose()
  Fill-Round $g (Color 15 23 42) (P 140) (P 876) (P 134) (P 5) (P 3)
}

function Draw-Note($g) {
  Draw-Snap $g
  $shade = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(166, 15, 23, 42))
  $g.FillRectangle($shade, 0, 0, (P 414), (P 896))
  $shade.Dispose()
  Fill-Round $g $White (P 27) (P 280) (P 360) (P 250) (P 20)
  $title = Font (P 18) $true
  Draw-Text $g 'Add a note' $title $Ink (P 49) (P 300) (P 316) (P 26) Near Center
  $title.Dispose()
  $sub = Font (P 12) $false
  Draw-Text $g 'Use this before a camera photo or a Photo Library photo. A barcode scan does not use it. For example: cooked in olive oil, or half the plate.' $sub (Color 100 116 139) (P 49) (P 330) (P 316) (P 54) Near Near
  $sub.Dispose()
  Fill-Round $g $Bg (P 49) (P 392) (P 316) (P 44) (P 12)
  Stroke-Round $g $CardLine (P 49) (P 392) (P 316) (P 44) (P 12) (P 1.5)
  $input = Font (P 14) $false
  Draw-Text $g 'cooked in olive oil' $input $Ink (P 63) (P 392) (P 288) (P 44) Near Center
  $input.Dispose()
  Fill-Round $g (Color 241 245 249) (P 49) (P 452) (P 148) (P 48) (P 12)
  Fill-Round $g $Indigo (P 217) (P 452) (P 148) (P 48) (P 12)
  $b = Font (P 15) $true
  Draw-Text $g 'Cancel' $b (Color 71 85 105) (P 49) (P 452) (P 148) (P 48) Center Center
  Draw-Text $g 'Save note' $b $White (P 217) (P 452) (P 148) (P 48) Center Center
  $b.Dispose()
}

function Draw-Goal($g) {
  $g.Clear($White)
  Draw-Status $g
  $dotsOn = 1
  for ($i = 0; $i -lt 6; $i++) {
    $c = $Line
    if ($i -lt $dotsOn) { $c = $Indigo }
    $dot = New-Object System.Drawing.SolidBrush $c
    $g.FillEllipse($dot, (P 132) + ($i * (P 22)), (P 64), (P 8), (P 8))
    $dot.Dispose()
  }
  $skip = Font (P 15) $true
  Draw-Text $g 'Skip' $skip $Muted (P 320) (P 54) (P 74) (P 28) Far Center
  $skip.Dispose()
  $title = Font (P 28) $true
  Draw-Text $g 'What is your goal?' $title $Ink (P 24) (P 100) (P 366) (P 40) Near Center
  $title.Dispose()
  if ($script:Goal) {
    Draw-ImageCover $g $script:Goal (P 24) (P 152) (P 366) (P 232) (P 16)
  }
  $sample = Font (P 13) $false
  Draw-Text $g 'Sample' $sample $Muted (P 24) (P 392) (P 120) (P 20) Near Center
  $sample.Dispose()
  $choices = @('Lose Weight', 'Maintain', 'Build Muscle')
  for ($i = 0; $i -lt 3; $i++) {
    $y = (P 456) + ($i * (P 64))
    $on = $i -eq 0
    if ($on) {
      Fill-Round $g $Indigo (P 24) $y (P 366) (P 52) (P 14)
      $fg = $White
    } else {
      Fill-Round $g $Bg (P 24) $y (P 366) (P 52) (P 14)
      Stroke-Round $g $Line (P 24) $y (P 366) (P 52) (P 14) (P 1)
      $fg = $Ink
    }
    $t = Font (P 16) $true
    Draw-Text $g $choices[$i] $t $fg (P 24) $y (P 366) (P 52) Center Center
    $t.Dispose()
  }
  Fill-Round $g $Indigo (P 24) (P 680) (P 366) (P 52) (P 14)
  $go = Font (P 16) $true
  Draw-Text $g 'Continue' $go $White (P 24) (P 680) (P 366) (P 52) Center Center
  $go.Dispose()
  Fill-Round $g (Color 15 23 42) (P 140) (P 876) (P 134) (P 5) (P 3)
}

function Draw-Weight($g) {
  $g.Clear($Bg)
  Draw-Status $g
  $title = Font (P 26) $true
  Draw-Text $g 'Insights & Trends' $title $Ink (P 20) (P 52) (P 374) (P 32) Near Center
  $title.Dispose()
  Fill-Round $g $White (P 20) (P 100) (P 374) (P 520) (P 18)
  Stroke-Round $g $Line (P 20) (P 100) (P 374) (P 520) (P 18) (P 1)
  Fill-Round $g $IndigoSoft (P 36) (P 118) (P 40) (P 40) (P 20)
  $h = Font (P 16) $true
  Draw-Text $g 'Weight Progress & Trend' $h $Ink (P 86) (P 116) (P 240) (P 24) Near Center
  $h.Dispose()
  $sub = Font (P 13) $false
  Draw-Text $g 'Pounds' $sub $Muted (P 86) (P 140) (P 120) (P 18) Near Center
  $sub.Dispose()
  Fill-Round $g $Indigo (P 330) (P 122) (P 40) (P 36) (P 10)
  $plus = Font (P 20) $true
  Draw-Text $g '+' $plus $White (P 330) (P 122) (P 40) (P 36) Center Center
  $plus.Dispose()

  $stats = @(
    @{ L = 'Current'; V = '174.2 lbs' },
    @{ L = 'Start'; V = '180.4 lbs' },
    @{ L = 'Total Change'; V = '-6.2 lbs' }
  )
  for ($i = 0; $i -lt 3; $i++) {
    $x = (P 36) + ($i * (P 118))
    $l = Font (P 11) $false
    Draw-Text $g $stats[$i].L $l $Muted $x (P 176) (P 110) (P 16) Center Center
    $l.Dispose()
    $v = Font (P 14) $true
    $c = $Ink
    if ($i -eq 2) { $c = $GreenInk }
    Draw-Text $g $stats[$i].V $v $c $x (P 194) (P 110) (P 22) Center Center
    $v.Dispose()
  }
  $weights = @(180.4, 179.1, 178.0, 176.8, 175.5, 174.2)
  $min = 172.7
  $max = 181.9
  $left = P 48
  $right = P 366
  $top = P 250
  $bottom = P 520
  $penGrid = New-Object System.Drawing.Pen((Color 241 245 249), (P 1))
  $penGrid.DashStyle = [System.Drawing.Drawing2D.DashStyle]::Dash
  for ($i = 1; $i -le 3; $i++) {
    $y = $top + (($bottom - $top) * $i / 4)
    $g.DrawLine($penGrid, $left, $y, $right, $y)
  }
  $penGrid.Dispose()
  $pts = New-Object System.Drawing.PointF[] 6
  for ($i = 0; $i -lt 6; $i++) {
    $x = $left + (($right - $left) * $i / 5)
    $y = $bottom - (($bottom - $top) * (($weights[$i] - $min) / ($max - $min)))
    $pts[$i] = New-Object System.Drawing.PointF($x, $y)
  }
  $curve = New-Object System.Drawing.Pen($Indigo, (P 3))
  $curve.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $curve.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
  $g.DrawCurve($curve, $pts)
  $curve.Dispose()
  $brush = New-Object System.Drawing.SolidBrush $Indigo
  foreach ($pt in $pts) { $g.FillEllipse($brush, ($pt.X - (P 4)), ($pt.Y - (P 4)), (P 8), (P 8)) }
  $brush.Dispose()
  $last = $pts[5]
  $tag = Font (P 12) $true
  Draw-Text $g '174.2 lbs' $tag $Indigo ($last.X - (P 70)) ($last.Y - (P 22)) (P 64) (P 16) Far Center
  $tag.Dispose()
  Draw-Tabs $g 'Insights'
}

function Draw-Trial($g) {
  $g.Clear($White)
  if ($script:Plate) { Draw-ImageContain $g $script:Plate 0 (P 96) (P 414) (P 220) }
  Fill-Round $g $White (P 16) (P 54) (P 36) (P 36) (P 18)
  Stroke-Round $g $Line (P 16) (P 54) (P 36) (P 36) (P 18) (P 1)
  Draw-Chevron $g $Ink (P 16) (P 54) (P 36) $true
  $head = Font (P 26) $true
  Draw-Text $g 'Start your 7-day free trial to continue' $head $Ink (P 28) (P 328) (P 358) (P 72) Center Near
  $head.Dispose()
  $sub = Font (P 16) $false
  Draw-Text $g 'You pay nothing today. Cancel anytime.' $sub $Muted (P 28) (P 402) (P 358) (P 24) Center Center
  $sub.Dispose()

  Fill-Round $g $Bg (P 20) (P 440) (P 374) (P 108) (P 16)
  Stroke-Round $g $Ink (P 20) (P 440) (P 374) (P 108) (P 16) (P 1.5)
  Fill-Round $g $Ink (P 36) (P 452) (P 108) (P 22) (P 8)
  $pill = Font (P 11) $true
  Draw-Text $g '7 DAYS FREE' $pill $White (P 36) (P 452) (P 108) (P 22) Center Center
  $pill.Dispose()
  $t = Font (P 16) $true
  Draw-Text $g 'Start for free and save 75%' $t $Ink (P 36) (P 480) (P 340) (P 22) Near Center
  $t.Dispose()
  $p = Font (P 14) $false
  Draw-Text $g '$29.99 billed annually' $p (Color 51 65 85) (P 36) (P 504) (P 340) (P 18) Near Center
  Draw-Text $g '$2.50/mo' $p $Muted (P 36) (P 522) (P 340) (P 18) Near Center
  $p.Dispose()

  Fill-Round $g $White (P 20) (P 560) (P 374) (P 86) (P 16)
  Stroke-Round $g $Line (P 20) (P 560) (P 374) (P 86) (P 16) (P 1.5)
  $t = Font (P 16) $true
  Draw-Text $g 'Monthly' $t $Ink (P 36) (P 572) (P 340) (P 22) Near Center
  $t.Dispose()
  $p = Font (P 14) $false
  Draw-Text $g '$9.99/mo' $p (Color 51 65 85) (P 36) (P 596) (P 340) (P 18) Near Center
  Draw-Text $g '7 days free' $p $Muted (P 36) (P 614) (P 340) (P 18) Near Center
  $p.Dispose()

  Fill-Round $g $Indigo (P 20) (P 664) (P 374) (P 64) (P 16)
  $cta = Font (P 17) $true
  Draw-Text $g 'Start 7-Day Free Trial' $cta $White (P 20) (P 670) (P 374) (P 28) Center Center
  $cta.Dispose()
  $cta2 = Font (P 13) $false
  Draw-Text $g 'Nothing due today' $cta2 (Color 224 231 255) (P 20) (P 696) (P 374) (P 20) Center Center
  $cta2.Dispose()
  $fine = Font (P 12) $false
  Draw-Text $g '7 days free, then $29.99 per year. Cancel anytime.' $fine $Muted (P 24) (P 738) (P 366) (P 32) Center Near
  $fine.Dispose()
  $legal = Font (P 13) $true
  Draw-Text $g 'Terms    ·    Privacy    ·    Restore' $legal $Indigo (P 20) (P 820) (P 374) (P 28) Center Center
  $legal.Dispose()
  Fill-Round $g (Color 15 23 42) (P 140) (P 876) (P 134) (P 5) (P 3)
}

function Export-Set {
  $dir = Join-Path $root '1242x2688'
  New-Item -ItemType Directory -Force -Path $dir | Out-Null
  $platePath = Join-Path $app 'docs\preview-food-plate.jpg'
  $goalPath = Join-Path $app 'assets\onboarding\goal-sample-lose.jpg'
  if (Test-Path $platePath) { $script:Plate = [System.Drawing.Image]::FromFile($platePath) }
  if (Test-Path $goalPath) { $script:Goal = [System.Drawing.Image]::FromFile($goalPath) }
  $screens = @(
    @{ Name = '01-today.png'; Draw = { param($g) Draw-Today $g } },
    @{ Name = '02-snap.png'; Draw = { param($g) Draw-Snap $g } },
    @{ Name = '03-meal-saved.png'; Draw = { param($g) Draw-MealSaved $g } },
    @{ Name = '04-meal-detail.png'; Draw = { param($g) Draw-MealDetail $g } },
    @{ Name = '05-insights.png'; Draw = { param($g) Draw-Insights $g } },
    @{ Name = '06-barcode.png'; Draw = { param($g) Draw-Barcode $g } },
    @{ Name = '07-note.png'; Draw = { param($g) Draw-Note $g } },
    @{ Name = '08-goal.png'; Draw = { param($g) Draw-Goal $g } },
    @{ Name = '09-weight.png'; Draw = { param($g) Draw-Weight $g } },
    @{ Name = '10-trial.png'; Draw = { param($g) Draw-Trial $g } }
  )
  foreach ($screen in $screens) {
    $bmp = New-Object System.Drawing.Bitmap 1242, 2688
    $bmp.SetResolution(72, 72)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    & $screen.Draw $g
    $path = Join-Path $dir $screen.Name
    $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
    $g.Dispose()
    $bmp.Dispose()
    $check = [System.Drawing.Image]::FromFile($path)
    Write-Output ("{0}  {1}x{2}" -f $path, $check.Width, $check.Height)
    $check.Dispose()
  }
  if ($script:Plate) { $script:Plate.Dispose() }
  if ($script:Goal) { $script:Goal.Dispose() }
}

Export-Set
