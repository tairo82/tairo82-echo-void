@echo off
rem Echo of the Void - server-mods
rem Logic lives in tools\server-mods.ps1 (PowerShell 5.1, built into Windows 10/11).
chcp 65001 >nul
title Echo of the Void - server-mods
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0..\tools\server-mods.ps1" %*
echo.
pause
