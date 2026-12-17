<#
.SYNOPSIS
  Starts EarthHost automatically when the current user signs in to Windows.

.DESCRIPTION
  - Generates scripts\autostart.cmd with the absolute node.exe and project paths.
  - Creates a shortcut in the user's Startup folder.
  - The shortcut launches scripts\start-hidden.vbs, so no console window appears.
  - The manager keeps running after the browser is closed; logs go to logs\panel.log.

.NOTES
  Run from PowerShell (no administrator rights required):
    powershell -ExecutionPolicy Bypass -File .\scripts\install-autostart.ps1
#>

$ErrorActionPreference = 'Stop'

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$root = Split-Path -Parent $scriptDir
$node = (Get-Command node -ErrorAction Stop).Source
$server = Join-Path $root 'server.js'
$vbs = Join-Path $scriptDir 'start-hidden.vbs'
$cmdPath = Join-Path $scriptDir 'autostart.cmd'
$startup = [Environment]::GetFolderPath('Startup')
$shortcutPath = Join-Path $startup 'EarthHost.lnk'

if (-not (Test-Path -LiteralPath $server)) {
  throw "server.js not found at: $server"
}
if (-not (Test-Path -LiteralPath $vbs)) {
  throw "start-hidden.vbs not found at: $vbs"
}

$nonAscii = $root -match '[^\x00-\x7F]' -or $node -match '[^\x00-\x7F]'
if ($nonAscii) {
  Write-Warning 'The project or Node.js path contains non-ASCII characters.'
  Write-Warning 'If the panel does not start on sign-in, move the folder to an ASCII path (for example C:\node-panel).'
}

$cmdContent = @"
@echo off
chcp 65001 >nul
cd /d "$root"
if not exist "logs" mkdir "logs"
"$node" server.js >> "logs\panel.log" 2>&1
"@

# UTF-8 without BOM: cmd.exe handles it correctly together with chcp 65001.
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($cmdPath, $cmdContent, $utf8NoBom)

$shell = New-Object -ComObject WScript.Shell
$shortcut = $shell.CreateShortcut($shortcutPath)
$shortcut.TargetPath = Join-Path $env:WINDIR 'System32\wscript.exe'
$shortcut.Arguments = '"' + $vbs + '"'
$shortcut.WorkingDirectory = $root
$shortcut.Description = 'EarthHost - local project control panel'
$shortcut.IconLocation = "$node,0"
$shortcut.WindowStyle = 7
$shortcut.Save()

Write-Host ''
Write-Host '  Autostart installed successfully.' -ForegroundColor Green
Write-Host "  Launcher:  $cmdPath"
Write-Host "  Shortcut:  $shortcutPath"
Write-Host "  Panel log: $(Join-Path $root 'logs\panel.log')"
Write-Host ''
Write-Host '  It will start the next time you sign in to Windows.'
Write-Host '  To start it right now without signing out:'
Write-Host "    wscript.exe `"$vbs`""
Write-Host ''
Write-Host '  To remove it: powershell -ExecutionPolicy Bypass -File .\scripts\uninstall-autostart.ps1'
Write-Host ''

# Extra safety: explicit exit code so scheduled/automation callers see success.
exit 0
