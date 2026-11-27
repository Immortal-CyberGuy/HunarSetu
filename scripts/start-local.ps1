# Local alternative for Windows machines without Docker Desktop.
[CmdletBinding()]
param([ValidateRange(1024,65535)][int]$Port = 3000)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Push-Location -LiteralPath $root
try {
    $python = Join-Path $root '.venv\Scripts\python.exe'
    if (!(Test-Path -LiteralPath $python)) {
        & py -3.11 -m venv .venv
        if ($LASTEXITCODE -ne 0) {throw 'Install Python 3.11 with the Windows py launcher, then retry.'}
    }
    & $python -m pip install -r requirements.txt
    if ($LASTEXITCODE -ne 0) {throw 'Python dependency installation failed.'}
    & $python scripts/fetch_models.py
    if ($LASTEXITCODE -ne 0) {throw 'Model setup failed; check network access and available disk space.'}
    Write-Host "Open http://localhost:$Port/ and keep this terminal open. Ctrl+C stops the service."
    & $python -m uvicorn server.app:app --host 127.0.0.1 --port $Port --ws websockets --ws-max-size 65536 --ws-max-queue 8 --no-access-log
    if ($LASTEXITCODE -ne 0) {throw 'The app stopped with an error. Check the message above.'}
} finally { Pop-Location }
