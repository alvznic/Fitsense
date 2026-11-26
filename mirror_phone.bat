@echo off
echo Starting Phone Mirror...
"C:\Users\own\AppData\Local\Microsoft\WinGet\Packages\Genymobile.scrcpy_Microsoft.Winget.Source_8wekyb3d8bbwe\scrcpy-win64-v4.0\scrcpy.exe" -s 192.168.1.6:5555
if %ERRORLEVEL% NEQ 0 (
    echo Retrying with default device...
    "C:\Users\own\AppData\Local\Microsoft\WinGet\Packages\Genymobile.scrcpy_Microsoft.Winget.Source_8wekyb3d8bbwe\scrcpy-win64-v4.0\scrcpy.exe"
)
