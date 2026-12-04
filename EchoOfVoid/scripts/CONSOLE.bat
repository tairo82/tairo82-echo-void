@echo off
rem Echo of the Void - RCON console
rem Logic lives in tools\console.ps1 (PowerShell 5.1, built into Windows 10/11).
chcp 65001 >nul
title Echo of the Void - RCON console
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0..\tools\console.ps1" %*
echo.
pause
