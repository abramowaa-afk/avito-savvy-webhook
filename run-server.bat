@echo off
chcp 65001 >nul
title Savvy AI Webhook Server
color 0A

REM Блокируем закрытие окна
setlocal enabledelayedexpansion

echo ========================================
echo   Запуск вебхук-сервера для Savvy AI
echo ========================================
echo.

cd /d "%~dp0"
echo Текущая папка: %CD%
echo.

REM Проверка Node.js
where node >nul 2>&1
if errorlevel 1 (
    echo [ОШИБКА] Node.js не установлен!
    echo Установите Node.js с https://nodejs.org/
    echo.
    goto :end
)
echo [OK] Node.js: 
node --version
echo.

REM Проверка npm
where npm >nul 2>&1
if errorlevel 1 (
    echo [ОШИБКА] npm не найден!
    echo.
    goto :end
)
echo [OK] npm:
npm --version
echo.

REM Проверка файлов
if not exist "package.json" (
    echo [ОШИБКА] package.json не найден!
    echo.
    goto :end
)

if not exist "webhook-server-complete.js" (
    echo [ОШИБКА] webhook-server-complete.js не найден!
    echo.
    goto :end
)

REM Установка зависимостей
if not exist "node_modules" (
    echo [ИНФО] Устанавливаю зависимости...
    call npm install
    if errorlevel 1 (
        echo [ОШИБКА] Ошибка при установке зависимостей!
        echo.
        goto :end
    )
    echo [OK] Зависимости установлены
    echo.
)

REM Проверка порта
netstat -an | findstr ":3000" >nul 2>&1
if not errorlevel 1 (
    echo [ПРЕДУПРЕЖДЕНИЕ] Порт 3000 занят!
    echo Закройте программу, использующую порт 3000
    echo.
    goto :end
)

REM Запуск сервера
echo ========================================
echo   Запускаю сервер...
echo ========================================
echo.
echo Сервер будет доступен: http://localhost:3000
echo Для остановки нажмите Ctrl+C
echo.
echo ========================================
echo.

REM Запуск с перехватом всех ошибок
node webhook-server-complete.js
set EXIT_CODE=!ERRORLEVEL!

echo.
echo ========================================
if !EXIT_CODE! EQU 0 (
    echo [ИНФО] Сервер остановлен
) else (
    echo [ОШИБКА] Сервер завершился с кодом: !EXIT_CODE!
    echo Проверьте сообщения об ошибках выше
)
echo ========================================
echo.

:end
echo.
echo Нажмите любую клавишу для выхода...
pause >nul
exit /b
