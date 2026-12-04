@echo off
rem Echo of the Void - backup
rem Logic lives in tools\backup.ps1 (PowerShell 5.1, built into Windows 10/11).
chcp 65001 >nul
title Echo of the Void - backup
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0..\tools\backup.ps1" %*
echo.
pause
