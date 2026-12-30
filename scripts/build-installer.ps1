# Builds EarthHostSetup.exe: a Windows installer with an embedded app bundle.
# Requires .NET Framework csc.exe (ships with Windows) and npm (only for the
# production node_modules inside the bundle).
$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path $compiler)) {
  $compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework\v4.0.30319\csc.exe'
}
if (-not (Test-Path $compiler)) { throw 'csc.exe was not found.' }

$comp = 'C:\Windows\Microsoft.NET\assembly\GAC_MSIL\System.IO.Compression\v4.0_4.0.0.0__b77a5c561934e089\System.IO.Compression.dll'
$compFs = 'C:\Windows\Microsoft.NET\assembly\GAC_MSIL\System.IO.Compression.FileSystem\v4.0_4.0.0.0__b77a5c561934e089\System.IO.Compression.FileSystem.dll'
$webview = Join-Path $root 'lib\webview2'
$webviewCore = Join-Path $webview 'Microsoft.Web.WebView2.Core.dll'
$webviewForms = Join-Path $webview 'Microsoft.Web.WebView2.WinForms.dll'
$webviewLoader = Join-Path $webview 'WebView2Loader.dll'
$icon = Join-Path $root 'scripts\launcher\app.ico'
$launcherSource = Join-Path $root 'scripts\launcher\NodeHostPanel.cs'
$installerSource = Join-Path $root 'scripts\installer\EarthHostSetup.cs'

$build = Join-Path $env:TEMP ('earthhost-build-' + [Guid]::NewGuid().ToString('N'))
$stage = Join-Path $build 'app'
New-Item -ItemType Directory -Force -Path $stage | Out-Null

Write-Host '1/4 Compiling launcher...'
$innerExe = Join-Path $stage 'NodeHostPanel.exe'
& $compiler /nologo /target:winexe /platform:x64 /codepage:65001 /optimize+ `
  /reference:System.dll /reference:System.Drawing.dll /reference:System.Windows.Forms.dll /reference:System.Core.dll `
  "/reference:$webviewCore" "/reference:$webviewForms" "/reference:$comp" "/reference:$compFs" `
  "/win32icon:$icon" "/resource:$icon,NodeHostPanel.app.ico" "/out:$innerExe" $launcherSource
if ($LASTEXITCODE -ne 0) { throw "Launcher compile failed ($LASTEXITCODE)." }

Write-Host '2/4 Staging app files...'
Copy-Item -Force $webviewCore $stage
Copy-Item -Force $webviewForms $stage
Copy-Item -Force $webviewLoader $stage
foreach ($item in @('server.js', 'package.json', 'package-lock.json', 'config.example.json', 'README.md', 'LICENSE')) {
  $p = Join-Path $root $item
  if (Test-Path $p) { Copy-Item -Force $p $stage }
}
foreach ($dir in @('lib', 'public', 'examples', 'scripts')) {
  $p = Join-Path $root $dir
  if (Test-Path $p) { Copy-Item -Recurse -Force $p (Join-Path $stage $dir) }
}
# Do not ship build/runtime folders inside the bundle.
foreach ($junk in @('logs', 'uploads', 'config.json', 'node_modules', 'docs', 'test', 'tests')) {
  $p = Join-Path $stage $junk
  if (Test-Path $p) { Remove-Item -Recurse -Force $p }
}

Write-Host '3/4 Installing production node_modules...'
Push-Location $stage
try {
  & npm ci --omit=dev --no-audit --no-fund | Out-Null
  if ($LASTEXITCODE -ne 0) { throw "npm ci failed ($LASTEXITCODE)." }
} finally { Pop-Location }

$appZip = Join-Path $build 'app.zip'
Add-Type -AssemblyName System.IO.Compression.FileSystem
[System.IO.Compression.ZipFile]::CreateFromDirectory($stage, $appZip, [System.IO.Compression.CompressionLevel]::Optimal, $false)

Write-Host '4/4 Compiling installer...'
$out = Join-Path $root 'EarthHostSetup.exe'
& $compiler /nologo /target:winexe /platform:x64 /codepage:65001 /optimize+ `
  /reference:System.dll /reference:System.Drawing.dll /reference:System.Windows.Forms.dll /reference:System.Core.dll `
  "/reference:$comp" "/reference:$compFs" `
  "/win32icon:$icon" "/resource:$icon,NodeHostPanel.app.ico" `
  "/resource:$appZip,EarthHost.app.zip" `
  "/out:$out" $installerSource
if ($LASTEXITCODE -ne 0) { throw "Installer compile failed ($LASTEXITCODE)." }

Remove-Item -Recurse -Force $build
Write-Host "Built: $out"
