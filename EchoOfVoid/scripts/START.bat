@echo off
rem Echo of the Void - server
rem Logic lives in tools\start.ps1 (PowerShell 5.1, built into Windows 10/11).
chcp 65001 >nul
title Echo of the Void - server
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0..\tools\start.ps1" %*
echo.
pause
