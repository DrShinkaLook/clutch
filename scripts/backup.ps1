# Clutch database backup (Windows PowerShell)
# Saves a full copy of the live database to the "backups" folder, which is never uploaded to GitHub.
# Keeps the newest 12 copies. Run it from anywhere:
#   powershell -ExecutionPolicy Bypass -File scripts\backup.ps1
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$dir  = Join-Path $root "backups"
New-Item -ItemType Directory -Force -Path $dir | Out-Null
$file = Join-Path $dir ("clutch-db-" + (Get-Date -Format "yyyy-MM-dd-HHmm") + ".sql")
Push-Location $root
try {
  npx wrangler d1 export clutch-db --remote --output "$file"
  if (-not (Test-Path $file) -or (Get-Item $file).Length -lt 100) { throw "The backup file is missing or empty." }
} finally { Pop-Location }
Get-ChildItem $dir -Filter "clutch-db-*.sql" | Sort-Object Name -Descending | Select-Object -Skip 12 | Remove-Item
Write-Host "Backup saved: $file"
Write-Host "This file holds user accounts (hashed passwords, emails). Keep it private. Never upload it to GitHub."
