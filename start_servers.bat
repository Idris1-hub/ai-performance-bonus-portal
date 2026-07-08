@echo off
title TaskGenius - Server Launcher
color 0A
cls

echo.
echo  ████████╗ █████╗ ███████╗██╗  ██╗     ██████╗ ███████╗███╗   ██╗██╗██╗   ██╗███████╗
echo     ██╔══╝██╔══██╗██╔════╝██║ ██╔╝    ██╔════╝ ██╔════╝████╗  ██║██║██║   ██║██╔════╝
echo     ██║   ███████║███████╗█████╔╝     ██║  ███╗█████╗  ██╔██╗ ██║██║██║   ██║███████╗
echo     ██║   ██╔══██║╚════██║██╔═██╗     ██║   ██║██╔══╝  ██║╚██╗██║██║██║   ██║╚════██║
echo     ██║   ██║  ██║███████║██║  ██╗    ╚██████╔╝███████╗██║ ╚████║██║╚██████╔╝███████║
echo     ╚═╝   ╚═╝  ╚═╝╚══════╝╚═╝  ╚═╝    ╚═════╝ ╚══════╝╚═╝  ╚═══╝╚═╝ ╚═════╝ ╚══════╝
echo.
echo  AI-Powered Task Management System
echo  ════════════════════════════════════════════════════════════════
echo.

REM ============================================================
REM  🔑 مفتاح Anthropic AI API
REM  ضع مفتاحك هنا بدلاً من YOUR_API_KEY_HERE
REM  احصل عليه من: https://console.anthropic.com/api-keys
REM ============================================================
set ANTHROPIC_API_KEY=YOUR_API_KEY_HERE

REM التحقق من وجود المفتاح
if "%ANTHROPIC_API_KEY%"=="YOUR_API_KEY_HERE" (
    echo  ⚠️  AI API Key not set.
    echo  ℹ️  File analysis will use basic fallback mode.
    echo  ℹ️  To enable full AI: Replace YOUR_API_KEY_HERE in this file
    echo      with your key from https://console.anthropic.com/api-keys
    echo.
) else (
    echo  ✅ Anthropic AI API Key loaded successfully!
    echo.
)

echo [1/3] Starting Python AI Service (Port 5000)...
start "TaskGenius - Python AI" cmd /k "python Backend\ai_service.py"

echo Waiting for Python to initialize...
timeout /t 3 /nobreak > nul

echo [2/3] Starting Node.js Server (Port 3000)...
start "TaskGenius - Node.js" cmd /k "node Backend\app.js"

echo Waiting for Node.js to initialize...
timeout /t 2 /nobreak > nul

echo [3/3] Starting Frontend Server (Port 5501)...
start "TaskGenius - Frontend" cmd /k "python -m http.server 5501"

echo Waiting for Frontend to initialize...
timeout /t 2 /nobreak > nul

echo.
echo  ════════════════════════════════════════════════════════════════
echo  ✅  All Servers Started!
echo  ════════════════════════════════════════════════════════════════
echo.
echo  🐍  Python AI Service:    http://localhost:5000
echo  📦  Node.js Server:       http://localhost:3000
echo  🌐  Frontend Server:      http://localhost:5501
echo.
echo  📌  Keep all three windows open while using the application
echo.
echo  🔑  AI Analysis:
if "%ANTHROPIC_API_KEY%"=="YOUR_API_KEY_HERE" (
    echo      Status: Basic Fallback Mode
) else (
    echo      Status: ✅ Full AI Mode Active
)
echo  ════════════════════════════════════════════════════════════════
echo.

echo Opening Frontend in browser...
timeout /t 2 /nobreak > nul
start "" "http://127.0.0.1:5501/Frontend/Login.html"

echo.
echo Press any key to close this window (servers will keep running)...
pause > nul