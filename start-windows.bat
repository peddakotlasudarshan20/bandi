@echo off
title Bandi
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Get the LTS version from https://nodejs.org and try again.
  goto end
)
if not exist node_modules (
  echo Installing. This takes a minute or two the first time.
  call npm install
  if errorlevel 1 goto failed
)
if not exist .env (
  call npm run setup
  if errorlevel 1 goto failed
  call npm run admin
  if errorlevel 1 goto failed
  call npm run seed
)
echo.
echo Bandi opens at http://localhost:3000. Close this window to stop it.
start "" /b cmd /c "timeout /t 6 /nobreak >nul & start http://localhost:3000"
call npm run dev
goto end
:failed
echo.
echo That step did not finish. Read the message above, then run this file again.
:end
pause
