@echo off
setlocal
cd /d "%~dp0"
echo ====================================
echo        ALI - DESKTOP APP
echo ====================================
where node >nul 2>&1
if errorlevel 1 (
  echo Node.js was not found. Install Node.js 20 or later.
  pause
  exit /b 1
)
where cargo >nul 2>&1
if errorlevel 1 (
  echo Rust/Cargo was not found. Install Rust from https://rustup.rs/
  echo Also install Microsoft C++ Build Tools with Desktop development with C++.
  pause
  exit /b 1
)
if not exist node_modules (
  echo Installing JavaScript dependencies...
  call npm install
  if errorlevel 1 (pause & exit /b 1)
)
echo Opening ALI in a native Windows window...
call npm run desktop:dev
if errorlevel 1 pause
