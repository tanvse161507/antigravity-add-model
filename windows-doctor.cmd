@echo off
setlocal
node "%~dp0scripts\windows-doctor.mjs" %*
set EXITCODE=%ERRORLEVEL%
if "%~1"=="" pause
exit /b %EXITCODE%
