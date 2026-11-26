@echo off
setlocal
echo ========================================================
echo         FitSense Wireless Screen Mirroring (scrcpy)
echo ========================================================
echo.

set DEFAULT_IP=192.168.1.6

set /p PHONE_IP="Press Enter to use [%DEFAULT_IP%] or enter new IP: "
if "%PHONE_IP%"=="" set PHONE_IP=%DEFAULT_IP%

echo.
echo Connecting to %PHONE_IP%:5555 ...
adb connect %PHONE_IP%:5555

echo.
echo Starting Wireless Screen Copy...
"C:\Users\own\AppData\Local\Microsoft\WinGet\Packages\Genymobile.scrcpy_Microsoft.Winget.Source_8wekyb3d8bbwe\scrcpy-win64-v4.0\scrcpy.exe" -s %PHONE_IP%:5555

pause
