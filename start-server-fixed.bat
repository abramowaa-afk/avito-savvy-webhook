@echo off
chcp 65001 >nul
title Savvy AI Webhook Server
color 0A

E:
cd E:\avito_API

echo ========================================
echo   Запуск вебхук-сервера
echo ========================================
echo.

REM Проверка порта 3000
echo [ИНФО] Проверяю порт 3000...
netstat -ano | findstr :3000 >nul 2>&1
if not errorlevel 1 (
    echo [ПРЕДУПРЕЖДЕНИЕ] Порт 3000 занят!
    echo Завершаю старые процессы...
    for /f "tokens=5" %%a in ('netstat -ano ^| findstr :3000') do (
        taskkill /F /PID %%a >nul 2>&1
    )
    timeout /t 2 >nul
    echo [OK] Порт освобожден
    echo.
)

REM Проверка зависимостей
if not exist "node_modules" (
    echo [ИНФО] Устанавливаю зависимости...
    call npm install
    if errorlevel 1 (
        echo [ОШИБКА] Не удалось установить зависимости!
        pause
        exit /b 1
    )
)

echo ========================================
echo   Запускаю сервер...
echo ========================================
echo.
echo Сервер: http://localhost:3000
echo Health: http://localhost:3000/health
echo.
echo Для остановки нажмите Ctrl+C
echo.
echo ========================================
echo.

node webhook-server-complete.js

echo.
echo Сервер остановлен.
pause
