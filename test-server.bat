@echo off
chcp 65001 >nul
title Тест сервера
color 0B

echo ========================================
echo   Тестирование вебхук-сервера
echo ========================================
echo.

cd /d "%~dp0"

REM Проверка Node.js
echo [1/5] Проверка Node.js...
where node >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo [ОШИБКА] Node.js не установлен!
    goto :error
)
node --version
echo [OK] Node.js установлен
echo.

REM Проверка npm
echo [2/5] Проверка npm...
where npm >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo [ОШИБКА] npm не найден!
    goto :error
)
npm --version
echo [OK] npm установлен
echo.

REM Проверка файлов
echo [3/5] Проверка файлов проекта...
if not exist "package.json" (
    echo [ОШИБКА] package.json не найден!
    goto :error
)
if not exist "webhook-server-complete.js" (
    echo [ОШИБКА] webhook-server-complete.js не найден!
    goto :error
)
echo [OK] Все файлы на месте
echo.

REM Проверка зависимостей
echo [4/5] Проверка зависимостей...
if not exist "node_modules" (
    echo [ПРЕДУПРЕЖДЕНИЕ] node_modules не найден
    echo Запустите: npm install
    echo.
) else (
    echo [OK] Зависимости установлены
)
echo.

REM Проверка порта
echo [5/5] Проверка порта 3000...
netstat -an | findstr ":3000" >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    echo [ПРЕДУПРЕЖДЕНИЕ] Порт 3000 уже занят!
    echo Закройте другое приложение или измените порт в webhook-server-complete.js
    echo.
) else (
    echo [OK] Порт 3000 свободен
)
echo.

echo ========================================
echo   Все проверки пройдены!
echo ========================================
echo.
echo Теперь можно запустить сервер:
echo   1. Запустите start-server.bat
echo   2. Или выполните: npm start
echo.
pause
exit /b 0

:error
echo.
echo ========================================
echo   Обнаружены ошибки!
echo ========================================
echo.
echo Исправьте ошибки и попробуйте снова.
echo.
pause
exit /b 1
