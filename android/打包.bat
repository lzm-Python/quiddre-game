@echo off
chcp 65001 >nul
rem Quiddre Game 一键打包（Windows 本机）
rem 双击本文件即可，产物在 app\build\outputs\apk\release\app-release.apk

set JAVA_HOME=C:\DevKit\jdk\jdk-17.0.2
set ANDROID_HOME=C:\android-sdk
set PATH=%JAVA_HOME%\bin;%PATH%

cd /d "%~dp0"

echo [1/2] 清掉上次的产物
if exist "app\build\outputs\apk\release\app-release.apk" del /f /q "app\build\outputs\apk\release\app-release.apk"

echo [2/2] 开始构建 ...
call C:\DevKit\gradle\gradle-8.11.1\bin\gradle.bat assembleRelease --no-daemon

if exist "app\build\outputs\apk\release\app-release.apk" (
    echo.
    echo 构建成功，正在复制到项目根目录 ...
    copy /y "app\build\outputs\apk\release\app-release.apk" "..\QuiddreGame-1.0.0.apk" >nul
    echo 完成：QuiddreGame-1.0.0.apk
) else (
    echo.
    echo 构建失败，请检查上面的报错。
)

pause
