param(
  [Parameter(Mandatory = $true)][string]$PluginName,
  [string]$ExpectedSections = "",
  [int]$MinGrouped = 1,
  [string]$ReaperExe = "C:\Program Files\REAPER (x64)\reaper.exe",
  [string]$ReportPath = "$PSScriptRoot\reaper_param_groups_report.json",
  [int]$TimeoutSeconds = 45
)

$ErrorActionPreference = "Stop"
if (-not (Test-Path $ReaperExe)) {
  throw "REAPER executable not found: $ReaperExe"
}

$luaScript = Join-Path $PSScriptRoot "reaper_param_groups.lua"
if (-not (Test-Path $luaScript)) {
  throw "Lua verifier not found: $luaScript"
}

if (Test-Path $ReportPath) { Remove-Item $ReportPath -Force }

$env:ABD_REAPER_PLUGIN = $PluginName
$env:ABD_REAPER_EXPECTED_SECTIONS = $ExpectedSections
$env:ABD_REAPER_MIN_GROUPED = [string]$MinGrouped
$env:ABD_REAPER_REPORT = $ReportPath
$env:ABD_REAPER_QUIET = "1"

$proc = Start-Process -FilePath $ReaperExe -ArgumentList @("-newinst", "-nonewinst", $luaScript) -PassThru
$finished = $proc.WaitForExit($TimeoutSeconds * 1000)
if (-not $finished) {
  $proc.Kill()
  throw "REAPER timed out after $TimeoutSeconds s"
}

if (-not (Test-Path $ReportPath)) {
  throw "REAPER exited without generating report: $ReportPath"
}

$report = Get-Content -Raw -Path $ReportPath | ConvertFrom-Json
if (-not $report.ok) {
  throw "REAPER param group check failed: $($report.reason)"
}

Write-Host "OK: REAPER param group check passed for '$PluginName' (grouped=$($report.groupedCount))"
