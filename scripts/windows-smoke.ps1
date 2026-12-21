param(
  [Parameter(Mandatory = $true)]
  [string]$InstallerPath
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path $InstallerPath)) {
  throw "Installer not found: $InstallerPath"
}
$installer = (Resolve-Path $InstallerPath).Path
Write-Host "== Pythonia Windows clean-install smoke test =="
Write-Host "Installer: $installer"

# Silent NSIS install for the current user (no admin required).
$install = Start-Process -FilePath $installer -ArgumentList "/S" -Wait -PassThru
if ($install.ExitCode -ne 0) {
  throw "Installer exited with code $($install.ExitCode)"
}
Start-Sleep -Seconds 3

$candidates = @(
  (Join-Path $env:LOCALAPPDATA "Pythonia\Pythonia.exe"),
  (Join-Path $env:LOCALAPPDATA "Pythonia\pythonia.exe"),
  (Join-Path $env:LOCALAPPDATA "Programs\Pythonia\Pythonia.exe")
)
$exe = $candidates | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $exe) {
  $found = Get-ChildItem -Path $env:LOCALAPPDATA -Filter "Pythonia.exe" -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($found) { $exe = $found.FullName }
}
if (-not $exe) {
  throw "Pythonia.exe was not found under LOCALAPPDATA after installation."
}
Write-Host "Installed executable: $exe"

# Launch the installed desktop app and verify it stays alive.
$proc = Start-Process -FilePath $exe -PassThru
Start-Sleep -Seconds 8
if ($proc.HasExited) {
  throw "Installed Pythonia exited immediately with code $($proc.ExitCode)"
}
Write-Host "App launched and stayed running (pid $($proc.Id))."
Stop-Process -Id $proc.Id -Force
Start-Sleep -Seconds 1

# Silent uninstall and verify the main executable is gone.
$uninstaller = Join-Path (Split-Path $exe) "uninstall.exe"
if (Test-Path $uninstaller) {
  $uninstall = Start-Process -FilePath $uninstaller -ArgumentList "/S" -Wait -PassThru
  if ($uninstall.ExitCode -ne 0) {
    Write-Warning "Uninstaller exited with code $($uninstall.ExitCode)"
  }
  Start-Sleep -Seconds 3
  if (Test-Path $exe) {
    Write-Warning "Executable still present after silent uninstall: $exe"
  } else {
    Write-Host "Uninstalled cleanly."
  }
} else {
  Write-Warning "Uninstaller not found next to $exe"
}
Write-Host "Windows clean-install smoke test passed."
