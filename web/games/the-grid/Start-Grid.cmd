@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
 echo Install Node.js 22 or newer from https://nodejs.org/ then reopen this file.
 pause
 exit /b 1
)
if not exist node_modules\ws\index.js (
 call npm ci --no-audit --no-fund
 if errorlevel 1 (
  pause
  exit /b 1
 )
)
set PORT=3000
start "" http://localhost:3000
node server.js
pause
