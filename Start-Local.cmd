@echo off
setlocal
cd /d "%~dp0"
node start
if errorlevel 1 pause
