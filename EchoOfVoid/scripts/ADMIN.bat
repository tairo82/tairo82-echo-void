@echo off
rem Echo of the Void - admin
rem Logic lives in tools\admin.ps1 (PowerShell 5.1, built into Windows 10/11).
chcp 65001 >nul
title Echo of the Void - admin
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0..\tools\admin.ps1" %*
echo.
pause
