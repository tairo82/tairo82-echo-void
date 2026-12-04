@echo off
rem Echo of the Void - update
rem Logic lives in tools\update.ps1 (PowerShell 5.1, built into Windows 10/11).
chcp 65001 >nul
title Echo of the Void - update
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0..\tools\update.ps1" %*
echo.
pause
