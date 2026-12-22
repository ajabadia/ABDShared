param(
    [string]$Root = (Get-Location).Path,
    [string]$BuildDir = "",
    [switch]$SkipCleanClone,
    [switch]$SkipSecurity,
    [switch]$SkipLineLimits,
    [switch]$SkipTests,
    [switch]$DryRun,
    [switch]$Json,
    [switch]$Help
)

if ($Help) {
    node (Join-Path $PSScriptRoot "verify_release.mjs") --help
    exit 0
}

$scriptPath = Join-Path $PSScriptRoot "verify_release.mjs"
$nodeArgs = @($scriptPath, "--root", $Root)
if ($BuildDir) { $nodeArgs += @("--build-dir", $BuildDir) }
if ($SkipCleanClone) { $nodeArgs += "--skip-clean-clone" }
if ($SkipSecurity) { $nodeArgs += "--skip-security" }
if ($SkipLineLimits) { $nodeArgs += "--skip-line-limits" }
if ($SkipTests) { $nodeArgs += "--skip-tests" }
if ($DryRun) { $nodeArgs += "--dry-run" }
if ($Json) { $nodeArgs += "--json" }

& node @nodeArgs
exit $LASTEXITCODE
