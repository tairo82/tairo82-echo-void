@echo off
rem Echo of the Void - restart
rem Logic lives in tools\restart.ps1 (PowerShell 5.1, built into Windows 10/11).
chcp 65001 >nul
title Echo of the Void - restart
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0..\tools\restart.ps1" %*
echo.
pause
