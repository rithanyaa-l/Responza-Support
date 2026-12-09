# Starts Responza on this computer: checks MongoDB, then opens the API and the website in two windows.
# Run from the project folder:  powershell -ExecutionPolicy Bypass -File .\start-local.ps1
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')

if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw 'Node.js is not installed. Install it with: winget install OpenJS.NodeJS.LTS' }

# MongoDB must be listening on 127.0.0.1:27017
$up = Test-NetConnection 127.0.0.1 -Port 27017 -InformationLevel Quiet -WarningAction SilentlyContinue
if (-not $up) {
  try { Start-Service MongoDB -ErrorAction Stop; Start-Sleep -Seconds 3 } catch { throw 'MongoDB is not running. Start the "MongoDB" service (Services app, or Start-Service MongoDB in an admin terminal).' }
}

if (-not (Test-Path 'backend\.env')) { throw 'backend\.env is missing. Copy backend\.env.example to backend\.env and fill in the secrets and ADMIN_PASSWORD.' }
if (-not (Test-Path 'backend\node_modules') -or -not (Test-Path 'frontend\node_modules')) {
  Write-Host 'Installing packages (first run only)...'
  npm.cmd --prefix backend install --no-audit --no-fund
  npm.cmd --prefix frontend install --no-audit --no-fund
}

Start-Process powershell -ArgumentList '-NoExit', '-Command', "`$host.UI.RawUI.WindowTitle='Responza API (port 4000)'; Set-Location '$PSScriptRoot'; npm.cmd --prefix backend run dev"
Start-Process powershell -ArgumentList '-NoExit', '-Command', "`$host.UI.RawUI.WindowTitle='Responza website (port 5173)'; Set-Location '$PSScriptRoot'; npm.cmd --prefix frontend run dev"

Write-Host 'Waiting for the website to start...'
for ($i = 0; $i -lt 60; $i++) {
  if (Test-NetConnection 127.0.0.1 -Port 5173 -InformationLevel Quiet -WarningAction SilentlyContinue) { break }
  Start-Sleep -Seconds 1
}
Start-Process 'http://localhost:5173'
Write-Host 'Responza is running at http://localhost:5173  (sign in with ADMIN_EMAIL / ADMIN_PASSWORD from backend\.env).'
Write-Host 'To stop it, close the two "Responza" windows.'
