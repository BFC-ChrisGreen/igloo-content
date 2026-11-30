@echo off
rem Updates the Igloo games on this PC from GitHub. setup.ps1 runs this at every log-in
rem ("quiet": no pauses) and puts an "Update Igloo games" shortcut on the desktop.
setlocal
set "REPO=%~dp0..\.."
set GIT_LFS_SKIP_SMUDGE=1
set QUIET=%1

tasklist /fi "imagename eq Igloo Remote.exe" 2>nul | find /i "Igloo Remote.exe" >nul
if not errorlevel 1 (
  echo Igloo Remote is running. Close it first, then update again.
  if /i not "%QUIET%"=="quiet" pause
  exit /b 1
)

echo Updating the Igloo games...
git -C "%REPO%" pull --ff-only
if errorlevel 1 (
  echo.
  echo The update didn't work: no internet, or the GitHub sign-in needs renewing.
  echo The games you already have still work.
  if /i not "%QUIET%"=="quiet" pause
  exit /b 1
)
echo.
echo Up to date. If a game is open in the Igloo, reload it to get the new version.
if /i not "%QUIET%"=="quiet" pause
