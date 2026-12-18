@echo off
REM pegasus installer launcher.
REM
REM Windows blocks .ps1 files by default on a fresh account. This wrapper runs
REM the installer with the policy bypassed for this one process only, so the
REM user never has to change a setting.

setlocal
set "HERE=%~dp0"
set "ZIP=%~1"

if "%ZIP%"=="" (
  powershell -NoProfile -ExecutionPolicy Bypass -File "%HERE%install.ps1"
) else (
  powershell -NoProfile -ExecutionPolicy Bypass -File "%HERE%install.ps1" -Zip "%ZIP%"
)

if errorlevel 1 (
  echo.
  echo Install failed. Scroll up for the reason.
  if not defined PEGASUS_NO_PAUSE pause
  exit /b 1
)

echo.
if not defined PEGASUS_NO_PAUSE pause
