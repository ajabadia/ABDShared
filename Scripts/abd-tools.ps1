$launcher = Join-Path $PSScriptRoot "abd-tools.mjs"
& node $launcher @args
exit $LASTEXITCODE
