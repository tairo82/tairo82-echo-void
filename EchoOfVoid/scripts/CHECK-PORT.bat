@echo off
rem Echo of the Void - network check
rem Logic lives in tools\check-port.ps1 (PowerShell 5.1, built into Windows 10/11).
chcp 65001 >nul
title Echo of the Void - network check
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0..\tools\check-port.ps1" %*
echo.
pause
