# uso: powershell -File tools/fotos.ps1 -Quadros 40,280,390 -Nome folha2
# Tira fotos dos quadros (composição Aviao) e junta numa folha out/ep01/fotos/<Nome>.jpg
param([int[]]$Quadros, [string]$Nome = 'folha', [string]$Comp = 'Aviao', [double]$Escala = 0.4)
Set-Location (Split-Path -Parent $PSScriptRoot)
$env:CHROME = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
$env:COMP = $Comp
$env:REMOTION_TMP = 'D:\remotion-tmp'
$dir = 'out/ep01/fotos'
New-Item -ItemType Directory $dir -Force | Out-Null
node scripts/bridge-stills.mjs "$dir/x_" ($Quadros -join ',') $Escala 2>&1 | Select-String '^still|Error|error' | ForEach-Object { $_.Line }
$in = @(); foreach ($f in $Quadros) { $in += '-i'; $in += "$dir/x_$f.jpg" }
$n = $Quadros.Count
$cols = [Math]::Min(7, $n)
$w = [int](1080 * $Escala); $h = [int](1920 * $Escala)
$layout = (0..($n - 1) | ForEach-Object { "$(($_ % $cols) * $w)_$([Math]::Floor($_ / $cols) * $h)" }) -join '|'
ffmpeg -y -loglevel error @in -filter_complex "xstack=inputs=${n}:layout=${layout}:fill=black,scale=1512:-1" "$dir/$Nome.jpg"
"folha: $dir/$Nome.jpg"
