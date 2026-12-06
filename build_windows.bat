@echo off
setlocal
cd /d "%~dp0"
echo ====================================
echo         BUILD ALI FOR WINDOWS
echo ====================================
where node >nul 2>&1
if errorlevel 1 (echo Install Node.js 20+ first. & pause & exit /b 1)
where cargo >nul 2>&1
if errorlevel 1 (echo Install Rust 1.90+ and Microsoft C++ Build Tools first. & pause & exit /b 1)
call npm install
if errorlevel 1 (echo npm install failed. & pause & exit /b 1)
call npm run desktop:build
if errorlevel 1 (echo Build failed. & pause & exit /b 1)
echo.
echo Windows installer: src-tauri\target\release\bundle\
pause
