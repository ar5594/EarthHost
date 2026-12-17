<#
.SYNOPSIS
  Removes the EarthHost Windows startup shortcut.

.DESCRIPTION
  Deletes "EarthHost.lnk" (and the old "Node Host Panel.lnk") from Startup and the
  generated scripts\autostart.cmd. The panel itself (if already running) and its
  logs are not touched.

.NOTES
  powershell -ExecutionPolicy Bypass -File .\scripts\uninstall-autostart.ps1
#>

$ErrorActionPreference = 'Stop'

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$cmdPath = Join-Path $scriptDir 'autostart.cmd'
$startup = [Environment]::GetFolderPath('Startup')
$shortcutPath = Join-Path $startup 'EarthHost.lnk'
$oldShortcutPath = Join-Path $startup 'Node Host Panel.lnk'

$removed = $false

foreach ($path in @($shortcutPath, $oldShortcutPath)) {
  if (Test-Path -LiteralPath $path) {
    Remove-Item -LiteralPath $path -Force
    Write-Host "Removed shortcut: $path"
    $removed = $true
  }
}

if (Test-Path -LiteralPath $cmdPath) {
  Remove-Item -LiteralPath $cmdPath -Force
  Write-Host "Removed launcher: $cmdPath"
  $removed = $true
}

if (-not $removed) {
  Write-Host 'Nothing to remove. Autostart was not installed for this user.'
} else {
  Write-Host ''
  Write-Host 'Autostart removed. The panel will no longer start on sign-in.' -ForegroundColor Green
  Write-Host 'If it is currently running, stop it from the panel power button or with Ctrl+C.'
}
