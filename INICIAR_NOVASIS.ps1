$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$backend = Join-Path $root 'backend'
$frontend = Join-Path $root 'frontend'
$venv = Join-Path $root '.venv'

if (-not (Test-Path $venv)) {
  py -3.12 -m venv $venv
}

Write-Host 'Preparando backend...' -ForegroundColor Cyan
& (Join-Path $venv 'Scripts/python.exe') -m pip install -r (Join-Path $backend 'requirements.txt')

Write-Host 'Abriendo backend y frontend en ventanas separadas...' -ForegroundColor Green
Start-Process powershell -ArgumentList '-NoExit','-Command', "Set-Location '$backend'; & '$venv\Scripts\python.exe' -m uvicorn main:app --reload --host 127.0.0.1 --port 8000"
Start-Process powershell -ArgumentList '-NoExit','-Command', "Set-Location '$frontend'; npm.cmd install; npm.cmd run dev"
Write-Host 'Cuando Vite indique la URL, abre http://localhost:5173' -ForegroundColor Yellow
