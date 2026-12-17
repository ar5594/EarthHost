# Builds NodeHostPanel.exe from scripts/launcher/NodeHostPanel.cs.
# No download is needed: it uses the C# compiler that ships with Windows.
$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path $compiler)) {
  $compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework\v4.0.30319\csc.exe'
}
if (-not (Test-Path $compiler)) {
  throw 'csc.exe was not found. It ships with .NET Framework on Windows.'
}

$source = Join-Path $PSScriptRoot 'launcher\NodeHostPanel.cs'
$icon = Join-Path $PSScriptRoot 'launcher\app.ico'
$output = Join-Path $root 'NodeHostPanel.exe'
if (-not (Test-Path $source)) {
  throw "Source file is missing: $source"
}
if (-not (Test-Path $icon)) {
  throw "Icon file is missing: $icon"
}

$webview = Join-Path $PSScriptRoot '..\lib\webview2'
$webviewCore = Join-Path $webview 'Microsoft.Web.WebView2.Core.dll'
$webviewForms = Join-Path $webview 'Microsoft.Web.WebView2.WinForms.dll'
$webviewLoader = Join-Path $webview 'WebView2Loader.dll'
foreach ($dll in @($webviewCore, $webviewForms, $webviewLoader)) {
  if (-not (Test-Path $dll)) {
    throw "WebView2 file is missing: $dll"
  }
}

& $compiler /nologo /target:winexe /platform:x64 /codepage:65001 /optimize+ `
  /reference:System.dll /reference:System.Drawing.dll /reference:System.Windows.Forms.dll `
  /reference:System.Core.dll `
  "/reference:$webviewCore" "/reference:$webviewForms" `
  "/win32icon:$icon" "/resource:$icon,NodeHostPanel.app.ico" `
  "/out:$output" $source
if ($LASTEXITCODE -ne 0) {
  throw "Compile failed (exit $LASTEXITCODE)."
}

# The window uses the Edge WebView2 engine from these files next to the exe.
Copy-Item -Force $webviewCore $root
Copy-Item -Force $webviewForms $root
Copy-Item -Force $webviewLoader $root

Write-Host "Built: $output"
