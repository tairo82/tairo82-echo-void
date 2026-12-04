@echo off
rem Echo of the Void - status
rem Logic lives in tools\status.ps1 (PowerShell 5.1, built into Windows 10/11).
chcp 65001 >nul
title Echo of the Void - status
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0..\tools\status.ps1" %*
echo.
pause
