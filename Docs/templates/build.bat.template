@echo off
setlocal
cd /d "%~dp0"
set "NO_PAUSE=0"
if /I "%~1"=="nopause" set "NO_PAUSE=1"
if /I "%~2"=="nopause" set "NO_PAUSE=1"
node "..\ABDShared\Scripts\abd-tools.mjs" synth:build --repo "%~dp0"
set "ERR=%ERRORLEVEL%"
if "%NO_PAUSE%"=="0" pause
exit /b %ERR%
