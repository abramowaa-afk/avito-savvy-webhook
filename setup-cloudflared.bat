@echo off
chcp 65001 >nul
title Cloudflare Tunnel Setup
color 0B

echo ========================================
echo   Настройка Cloudflare Tunnel
echo ========================================
echo.

cd /d "%~dp0"

REM Проверка наличия cloudflared
if exist "cloudflared.exe" (
    echo [OK] cloudflared.exe найден
    goto :start
)

echo [ИНФО] cloudflared.exe не найден в текущей папке
echo.
echo Скачайте cloudflared:
echo 1. Откройте: https://github.com/cloudflare/cloudflared/releases/latest
echo 2. Скачайте: cloudflared-windows-amd64.exe
echo 3. Переименуйте в: cloudflared.exe
echo 4. Положите в папку: E:\avito_API
echo.
echo Нажмите любую клавишу после скачивания...
pause >nul

if not exist "cloudflared.exe" (
    echo [ОШИБКА] cloudflared.exe все еще не найден!
    echo Убедитесь, что файл находится в папке E:\avito_API
    echo.
    pause
    exit /b 1
)

:start
echo ========================================
echo   Запускаю Cloudflare Tunnel
echo ========================================
echo.
echo Сервер должен быть запущен на порту 3000
echo (запустите start-server-fixed.bat в другом окне)
echo.
echo Cloudflare Tunnel создаст публичный URL
echo Скопируйте HTTPS URL который появится ниже
echo.
echo ========================================
echo.

cloudflared tunnel --url http://localhost:3000

pause
