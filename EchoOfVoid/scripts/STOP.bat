@echo off
rem Echo of the Void - stop
rem Logic lives in tools\stop.ps1 (PowerShell 5.1, built into Windows 10/11).
chcp 65001 >nul
title Echo of the Void - stop
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0..\tools\stop.ps1" %*
echo.
pause
