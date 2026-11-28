@echo off
setlocal enabledelayedexpansion

cd /d "e:\KHÓA LUẬN\atelier-ai-reference-v2\atelier-ai-reference"

set "ATELIER_VTON_WEIGHTS=%cd%\weights"
set "ATELIER_VTON_DEVICE=cpu"
if "%ATELIER_VTON_STEPS%"=="" set "ATELIER_VTON_STEPS=30"

echo [VTON Service]
echo Weights: %ATELIER_VTON_WEIGHTS%
echo Device: %ATELIER_VTON_DEVICE%
echo Steps: %ATELIER_VTON_STEPS%
echo Log: vton-service.log
echo.

vton-env\Scripts\python -m uvicorn services.vton.app:app --host 127.0.0.1 --port 8001 > vton-service.log 2>&1
