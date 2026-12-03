<#
.SYNOPSIS
  Corre toda la suite con CodeCoverage.runsettings y muestra la cobertura
  de lineas consolidada de Domain y Application, mas los archivos con
  mas lineas sin cubrir (para saber donde agregar tests).

.EXAMPLE
  .\verificar-cobertura.ps1
  .\verificar-cobertura.ps1 -Umbral 75 -Top 20
#>
param(
    [double]$Umbral = 70,
    [int]$Top = 15
)

$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

if (-not (Test-Path (Join-Path $PSScriptRoot 'CodeCoverage.runsettings'))) {
    Write-Host "Falta CodeCoverage.runsettings en la raiz del repo." -ForegroundColor Red
    exit 1
}

function Format-Rangos([int[]]$nums) {
    $rangos = @()
    $ini = $null
    $prev = $null
    foreach ($n in ($nums | Sort-Object)) {
        if ($null -eq $ini) { $ini = $n; $prev = $n; continue }
        if ($n -eq $prev + 1) { $prev = $n; continue }
        $rangos += $(if ($ini -eq $prev) { "$ini" } else { "$ini-$prev" })
        $ini = $n
        $prev = $n
    }
    if ($null -ne $ini) { $rangos += $(if ($ini -eq $prev) { "$ini" } else { "$ini-$prev" }) }
    return ($rangos -join ',')
}

$resultados = Join-Path $PSScriptRoot 'TestResults'
if (Test-Path $resultados) { Remove-Item $resultados -Recurse -Force }

Write-Host "==> Ejecutando tests con cobertura..." -ForegroundColor Cyan
dotnet test --settings CodeCoverage.runsettings `
    --collect:"Code Coverage;Format=Cobertura" `
    --results-directory $resultados

if ($LASTEXITCODE -ne 0) {
    Write-Host "dotnet test termino con errores (tests fallando o error de configuracion). Revisa la salida de arriba." -ForegroundColor Red
    exit 1
}

$reportes = Get-ChildItem $resultados -Recurse -Filter '*.cobertura.xml'
if (-not $reportes) {
    Write-Host "No se genero ningun *.cobertura.xml en $resultados" -ForegroundColor Red
    exit 1
}

# Consolidacion por (ensamblado | archivo | nro de linea), maximo de hits.
$lineas = @{}
foreach ($reporte in $reportes) {
    [xml]$xml = Get-Content -Raw -LiteralPath $reporte.FullName
    foreach ($paquete in $xml.SelectNodes('//package')) {
        foreach ($clase in $paquete.SelectNodes('.//class')) {
            foreach ($linea in $clase.SelectNodes('lines/line')) {
                $clave = "$($paquete.name)|$($clase.filename)|$($linea.number)"
                $hits = [int]$linea.hits
                if (-not $lineas.ContainsKey($clave) -or $lineas[$clave] -lt $hits) {
                    $lineas[$clave] = $hits
                }
            }
        }
    }
}

$porEnsamblado = @{}
$porArchivo = @{}
foreach ($entrada in $lineas.GetEnumerator()) {
    $partes = $entrada.Key.Split('|')
    $ensamblado = $partes[0]
    $ruta = $partes[1]
    $numero = [int]$partes[2]
    $cubierta = $entrada.Value -gt 0

    if (-not $porEnsamblado.ContainsKey($ensamblado)) {
        $porEnsamblado[$ensamblado] = @{ Validas = 0; Cubiertas = 0 }
    }
    $porEnsamblado[$ensamblado].Validas++
    if ($cubierta) { $porEnsamblado[$ensamblado].Cubiertas++ }

    if (-not $porArchivo.ContainsKey($ruta)) {
        $porArchivo[$ruta] = @{ Validas = 0; Cubiertas = 0; Sin = (New-Object System.Collections.Generic.List[int]) }
    }
    $porArchivo[$ruta].Validas++
    if ($cubierta) { $porArchivo[$ruta].Cubiertas++ } else { $porArchivo[$ruta].Sin.Add($numero) }
}

Write-Host ""
Write-Host "==> Cobertura de lineas por ensamblado" -ForegroundColor Cyan
$totalValidas = 0
$totalCubiertas = 0
foreach ($e in ($porEnsamblado.Keys | Sort-Object)) {
    $v = $porEnsamblado[$e].Validas
    $c = $porEnsamblado[$e].Cubiertas
    $totalValidas += $v
    $totalCubiertas += $c
    $pct = if ($v -gt 0) { [math]::Round(100 * $c / $v, 2) } else { 0 }
    "{0,-34} {1,5}/{2,-5} {3,6}%" -f $e, $c, $v, $pct | Write-Host
}
$total = if ($totalValidas -gt 0) { [math]::Round(100 * $totalCubiertas / $totalValidas, 2) } else { 0 }
Write-Host ("{0,-34} {1,5}/{2,-5} {3,6}%" -f 'TOTAL', $totalCubiertas, $totalValidas, $total) -ForegroundColor Yellow

Write-Host ""
Write-Host "==> Top $Top archivos con mas lineas sin cubrir" -ForegroundColor Cyan
$ranking = $porArchivo.GetEnumerator() |
    Where-Object { $_.Value.Sin.Count -gt 0 } |
    Sort-Object { $_.Value.Sin.Count } -Descending |
    Select-Object -First $Top
foreach ($f in $ranking) {
    $nombre = $f.Key.Replace($PSScriptRoot + '\', '')
    $v = $f.Value.Validas
    $c = $f.Value.Cubiertas
    $pct = [math]::Round(100 * $c / $v, 1)
    Write-Host ("{0}  ({1}/{2} = {3}%, sin cubrir: {4})" -f $nombre, $c, $v, $pct, $f.Value.Sin.Count)
    Write-Host ("    lineas: {0}" -f (Format-Rangos $f.Value.Sin.ToArray())) -ForegroundColor DarkGray
}

Write-Host ""
$necesarias = [math]::Ceiling($Umbral / 100 * $totalValidas)
if ($total -ge $Umbral) {
    Write-Host "OK: $total% >= $Umbral%" -ForegroundColor Green
    exit 0
} else {
    $faltan = $necesarias - $totalCubiertas
    Write-Host "FALTA: $total% < $Umbral% (te faltan cubrir al menos $faltan lineas)" -ForegroundColor Red
    exit 1
}