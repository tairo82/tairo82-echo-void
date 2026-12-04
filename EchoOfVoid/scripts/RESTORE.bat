@echo off
rem Echo of the Void - restore
rem Logic lives in tools\restore.ps1 (PowerShell 5.1, built into Windows 10/11).
chcp 65001 >nul
title Echo of the Void - restore
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0..\tools\restore.ps1" %*
echo.
pause
