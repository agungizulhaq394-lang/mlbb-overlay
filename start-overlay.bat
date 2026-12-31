@echo off
title MLBB Auto Stream Overlay Server
cd /d "%~dp0"
for /f "tokens=*" %%i in ('fnm env --use-on-cd --shell cmd') do %%i
echo Starting MLBB Auto Stream Overlay on http://127.0.0.1:3847/ ...
node dist/server/index.js
pause
