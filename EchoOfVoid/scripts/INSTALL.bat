@echo off
rem Echo of the Void - install
rem Logic lives in tools\install.ps1 (PowerShell 5.1, built into Windows 10/11).
chcp 65001 >nul
title Echo of the Void - install
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0..\tools\install.ps1" %*
echo.
pause
