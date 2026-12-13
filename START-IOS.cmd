@echo off
setlocal
title MyDoc - Expo Go
cd /d "%~dp0"
where.exe node.exe >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 24 LTS from https://nodejs.org/
  pause
  exit /b 1
)
set "EXPO_NO_TELEMETRY=1"
set "MYDOC_SUBSCRIBER_TOKEN="
call npm.cmd ci
if errorlevel 1 goto failed
call node_modules\.bin\expo.cmd whoami
if errorlevel 1 (
  echo Sign in with the same Expo account as on your iPhone.
  call node_modules\.bin\expo.cmd login
  if errorlevel 1 goto failed
)
call npm.cmd run lan
if errorlevel 1 goto failed
exit /b 0
:failed
echo Check your connection and Expo account, then try again.
pause
exit /b 1
