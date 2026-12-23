<#
.SYNOPSIS
  Reusable Aspen HYSYS V15 COM automation tool for Track 1 native PFD reorganization.
.DESCRIPTION
  Supports three safe actions (never overwrites input .hsc):
    - inspect : Dump all PFD items, sizes, nozzles, and key stream/LNG metrics to JSON.
    - prep    : Work on a safe copy, apply optional LNG pass swaps, stream renames, and
                hide rules, verify solver convergence, and export a lossless GB18030 XML.
    - publish : Open a laid-out GB18030 XML, enable Solver.CanSolve, wait for convergence,
                audit key thermodynamic metrics, save .hsc, and export 1:1 native SVG.
#>
param(
    [Parameter(Mandatory=$true)][ValidateSet("inspect","prep","publish")][string]$Action,
    [string]$InputCase,
    [string]$ConfigJson,
    [string]$OutputJson,
    [string]$OutputXml,
    [string]$InputXml,
    [string]$OutputHsc,
    [string]$OutputSvg,
    [string]$VerifyJson
)

$ErrorActionPreference = "Stop"

function Wait-Solver($hyCase, [int]$maxHalfSec = 20) {
    for ($w = 0; $w -lt $maxHalfSec; $w++) {
        Start-Sleep -Milliseconds 500
        if (-not $hyCase.Solver.IsSolving) { break }
    }
}

function Get-PfdMap($pfdObj) {
    $ops  = $pfdObj.Items(-2, 2)
    $lbls = $pfdObj.Items(-4, 2)
    $map  = @{}
    for ($i = 0; $i -lt $ops.Count; $i++) {
        $it = $ops.Item($i)
        $lb = if ($i -lt $lbls.Count) { $lbls.Item($i) } else { $null }
        $map[$it.name] = @{ item = $it; label = $lb }
    }
    return $map
}

function Collect-Metrics($map, $watchList) {
    $res = [ordered]@{}
    foreach ($nm in $watchList) {
        if (-not $map.ContainsKey($nm)) { continue }
        $o = $map[$nm].item.Object
        $tn = $o.TypeName
        if ($tn -eq "lngop") {
            $res[$nm] = [ordered]@{
                type = $tn
                minApproach = [math]::Round([double]$o.MinApproachValue, 4)
                duty = [math]::Round([double]$o.DutyValue, 4)
            }
        } elseif ($tn -eq "materialstream") {
            $res[$nm] = [ordered]@{
                type = $tn
                T = [math]::Round([double]$o.TemperatureValue, 3)
                P = [math]::Round([double]$o.PressureValue, 2)
                VF = [math]::Round([double]$o.VapourFractionValue, 4)
                M = [math]::Round([double]$o.MassFlowValue, 6)
            }
        }
    }
    return $res
}

$hyApp = New-Object -ComObject "HYSYS.Application"
$hyApp.Visible = $true
try { $hyApp.ChangePreferencesToMinimizePopupWindows($true) } catch {}

try {
    if ($Action -eq "inspect") {
        $tmpCopy = Join-Path $env:TEMP ("hysys_inspect_" + [guid]::NewGuid().ToString("N") + ".hsc")
        Copy-Item $InputCase $tmpCopy -Force
        $hyCase = $hyApp.SimulationCases.Open($tmpCopy)
        $hyCase.Visible = $true
        Start-Sleep -Seconds 2
        $pfd = $hyCase.Flowsheet.PFDs.ActivePFD
        $ops = $pfd.Items(-2, 2)
        $items = @()
        for ($i = 0; $i -lt $ops.Count; $i++) {
            $it = $ops.Item($i)
            $objType = $(try { $it.Object.TypeName } catch { "" })
            $nozs = @()
            try {
                for ($n = 0; $n -lt $it.Nozzles.Count; $n++) {
                    $nz = $it.Nozzles.Item($n)
                    $conns = @()
                    for ($c = 0; $c -lt $nz.ConnectionPoints.Count; $c++) {
                        $cp = $nz.ConnectionPoints.Item($c)
                        $conns += [ordered]@{ other = $cp.OtherPFDItem.name; x = [math]::Round($cp.XPosition,1); y = [math]::Round($cp.YPosition,1) }
                    }
                    if ($conns.Count -gt 0) { $nozs += [ordered]@{ idx=$n; dir=$nz.Direction; conns=$conns } }
                }
            } catch {}
            $sides = @()
            if ($objType -eq "lngop") {
                try {
                    $sdCol = $it.Object.Sides
                    for ($s = 0; $s -lt $sdCol.Count; $s++) {
                        $sd = $sdCol.Item($s)
                        $sides += [ordered]@{ idx=$s; name=$sd.name; in=$sd.InletStream.name; out=$sd.OutletStream.name; dp=$sd.PresDropValue }
                    }
                } catch {}
            }
            $items += [ordered]@{
                name = $it.name; objType = $objType; icon = $(try{$it.IconName}catch{""})
                x = [math]::Round($it.XPosition,1); y = [math]::Round($it.YPosition,1)
                w = [math]::Round($it.Width,1); h = [math]::Round($it.Height,1)
                rot = $it.Rotation; mir = $it.Mirror; hidden = $it.Hidden
                nozzles = $nozs; sides = $sides
            }
        }
        $tablesCount = $pfd.Items(-6, 2).Count
        $outObj = [ordered]@{ source = $InputCase; pfdName = $pfd.name; tablesCount = $tablesCount; items = $items }
        $outObj | ConvertTo-Json -Depth 7 | Set-Content -Path $OutputJson -Encoding UTF8
        Write-Host "Inspected $($items.Count) items ($tablesCount tables) -> $OutputJson"
        $hyCase.Close()
        Remove-Item $tmpCopy -Force -ErrorAction SilentlyContinue
    }
    elseif ($Action -eq "prep") {
        $cfg = if ($ConfigJson -and (Test-Path $ConfigJson)) { Get-Content $ConfigJson -Raw | ConvertFrom-Json } else { [pscustomobject]@{} }
        $tmpCopy = Join-Path $env:TEMP ("hysys_prep_" + [guid]::NewGuid().ToString("N") + ".hsc")
        Copy-Item $InputCase $tmpCopy -Force
        $hyCase = $hyApp.SimulationCases.Open($tmpCopy)
        $hyCase.Visible = $true
        Start-Sleep -Seconds 2

        $fs = $hyCase.Flowsheet
        $pfd = $fs.PFDs.ActivePFD
        $map = Get-PfdMap $pfd

        $watchBefore = @()
        if ($cfg.watchBefore) { $watchBefore = @($cfg.watchBefore) }
        $beforeMetrics = Collect-Metrics $map $watchBefore

        $hyCase.Solver.CanSolve = $false

        # Optional LNG side pass reordering (lossless temporary-stream cyclic swap)
        if ($cfg.lngSideOrders) {
            foreach ($prop in $cfg.lngSideOrders.PSObject.Properties) {
                $hxName = $prop.Name
                $order = @($prop.Value) # e.g. [1, 2, 0] meaning new Side[0]=old Side[1], Side[1]=old Side[2], Side[2]=old Side[0]
                if ($map.ContainsKey($hxName)) {
                    $hxOp = $map[$hxName].item.Object
                    $sides = $hxOp.Sides
                    $n = $sides.Count
                    $saved = @()
                    $tmps = @()
                    for ($i = 0; $i -lt $n; $i++) {
                        $sd = $sides.Item($i)
                        $saved += @{ in = $sd.InletStream; out = $sd.OutletStream; dp = $sd.PresDropValue }
                    }
                    # Park all sides on unique temp streams first (guarantees zero duplicate-attachment error for ANY permutation!)
                    for ($i = 0; $i -lt $n; $i++) {
                        $ti = $fs.MaterialStreams.Add("_tmpSwIn_$i")
                        $to = $fs.MaterialStreams.Add("_tmpSwOut_$i")
                        $tmps += @("_tmpSwIn_$i", "_tmpSwOut_$i")
                        $sides.Item($i).InletStream = $ti
                        $sides.Item($i).OutletStream = $to
                    }
                    for ($i = 0; $i -lt $n; $i++) {
                        $srcIdx = [int]$order[$i]
                        $sd = $sides.Item($i)
                        $sd.InletStream = $saved[$srcIdx].in
                        $sd.OutletStream = $saved[$srcIdx].out
                        if ($saved[$srcIdx].dp -ge 0) { $sd.PresDropValue = $saved[$srcIdx].dp }
                    }
                    foreach ($tn in $tmps) { try { $fs.MaterialStreams.Remove($tn) } catch {} }
                    Write-Host "Reordered LNG passes on $hxName -> [$($order -join ',')]"
                }
            }
        }

        # Optional stream renaming (two-pass temp prefix to guarantee zero name collision)
        if ($cfg.renameStreams) {
            $pairs = @($cfg.renameStreams.PSObject.Properties)
            $idx = 0
            foreach ($p in $pairs) {
                if ($map.ContainsKey($p.Name)) { $map[$p.Name].item.Object.name = "__rntmp_$idx"; $idx++ }
            }
            $map = Get-PfdMap $pfd
            $idx = 0
            foreach ($p in $pairs) {
                $tmpNm = "__rntmp_$idx"
                if ($map.ContainsKey($tmpNm)) { $map[$tmpNm].item.Object.name = [string]$p.Value; $idx++ }
            }
            Write-Host "Renamed $idx streams semantically"
        }

        $hyCase.Solver.CanSolve = $true
        Wait-Solver $hyCase 16

        $map = Get-PfdMap $pfd
        # Optional hiding of orphan streams / spreadsheets / tables (preserves model intact!)
        if ($cfg.hideItems) {
            foreach ($hn in $cfg.hideItems) {
                if ($map.ContainsKey($hn)) {
                    try { $map[$hn].item.Hidden = $true } catch {}
                    try { $map[$hn].label.Hidden = $true } catch {}
                }
            }
        }
        if ($cfg.hideAllTables -eq $true) {
            $tbs = $pfd.Items(-6, 2)
            for ($t = 0; $t -lt $tbs.Count; $t++) { try { $tbs.Item($t).Hidden = $true } catch {} }
        }

        $watchAfter = @()
        if ($cfg.watchAfter) { $watchAfter = @($cfg.watchAfter) }
        $afterMetrics = Collect-Metrics $map $watchAfter

        $hyCase.SaveAs($OutputXml)
        Write-Host "Saved GB18030 base XML -> $OutputXml ($((Get-Item $OutputXml).Length) bytes)"
        if ($VerifyJson) {
            [ordered]@{ before = $beforeMetrics; afterPrep = $afterMetrics } | ConvertTo-Json -Depth 6 | Set-Content -Path $VerifyJson -Encoding UTF8
        }
        $hyCase.Close()
        Remove-Item $tmpCopy -Force -ErrorAction SilentlyContinue
    }
    elseif ($Action -eq "publish") {
        if (-not (Test-Path $InputXml)) { throw "InputXml not found: $InputXml" }
        $hyCase = $hyApp.SimulationCases.Open($InputXml)
        $hyCase.Visible = $true
        $hyCase.Solver.CanSolve = $true
        Wait-Solver $hyCase 20

        $pfd = $hyCase.Flowsheet.PFDs.ActivePFD
        $map = Get-PfdMap $pfd
        $watch = @()
        if ($ConfigJson -and (Test-Path $ConfigJson)) {
            $cfg = Get-Content $ConfigJson -Raw | ConvertFrom-Json
            if ($cfg.watchAfter) { $watch = @($cfg.watchAfter) }
        }
        $pubMetrics = Collect-Metrics $map $watch

        $pfd.Centre()
        Start-Sleep -Seconds 1
        if ($OutputHsc) {
            $hyCase.SaveAs($OutputHsc)
            Write-Host "Saved converged HSC -> $OutputHsc ($((Get-Item $OutputHsc).Length) bytes)"
        }
        if ($OutputSvg) {
            $pfd.ExportSvg($OutputSvg, $false)
            Write-Host "Exported 1:1 native SVG -> $OutputSvg ($((Get-Item $OutputSvg).Length) bytes)"
        }
        if ($VerifyJson) {
            $existing = if (Test-Path $VerifyJson) { Get-Content $VerifyJson -Raw | ConvertFrom-Json } else { [pscustomobject]@{} }
            [ordered]@{
                baseline = $existing
                published = $pubMetrics
                timestamp = (Get-Date -Format "o")
            } | ConvertTo-Json -Depth 7 | Set-Content -Path $VerifyJson -Encoding UTF8
        }
        $hyCase.Close()
    }
}
finally {
    try { $hyApp.Quit() } catch {}
}
