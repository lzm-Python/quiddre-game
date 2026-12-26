@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

set "JAVA_HOME=C:\DevKit\jdk\jdk-17.0.2"
set "ANDROID_HOME=C:\android-sdk"
set "ANDROID_SDK_ROOT=C:\android-sdk"

echo 正在编译 Quiddre Game ...
call "C:\DevKit\gradle\gradle-8.11.1\bin\gradle.bat" assembleRelease --no-daemon --console=plain
if errorlevel 1 (
  echo.
  echo 编译失败，看上面的报错。
  pause
  exit /b 1
)

copy /y "app\build\outputs\apk\release\app-release.apk" "..\QuiddreGame-2.2.1.apk" >nul
echo.
echo 完成：..\QuiddreGame-2.2.1.apk
pause