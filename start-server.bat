@echo off
chcp 65001 >nul
title Savvy AI Webhook Server
color 0A

echo ========================================
echo   Запуск вебхук-сервера для Savvy AI
echo ========================================
echo.

REM Переход в папку скрипта
cd /d "%~dp0"

REM Проверка наличия Node.js
where node >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo [ОШИБКА] Node.js не установлен!
    echo.
    echo Пожалуйста, установите Node.js:
    echo 1. Откройте https://nodejs.org/
    echo 2. Скачайте LTS версию
    echo 3. Установите и перезапустите компьютер
    echo 4. Затем запустите этот файл снова
    echo.
    echo Нажмите любую клавишу для выхода...
    pause >nul
    exit /b 1
)

echo [OK] Node.js найден
node --version
echo.

REM Проверка наличия npm
where npm >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo [ОШИБКА] npm не найден!
    echo.
    echo Нажмите любую клавишу для выхода...
    pause >nul
    exit /b 1
)

echo [OK] npm найден
npm --version
echo.

REM Проверка наличия package.json
if not exist "package.json" (
    echo [ОШИБКА] Файл package.json не найден!
    echo Убедитесь, что вы запускаете скрипт из папки проекта.
    echo.
    echo Текущая папка: %CD%
    echo.
    echo Нажмите любую клавишу для выхода...
    pause >nul
    exit /b 1
)

REM Проверка наличия webhook-server-complete.js
if not exist "webhook-server-complete.js" (
    echo [ОШИБКА] Файл webhook-server-complete.js не найден!
    echo Убедитесь, что все файлы проекта на месте.
    echo.
    echo Нажмите любую клавишу для выхода...
    pause >nul
    exit /b 1
)

REM Проверка наличия node_modules
if not exist "node_modules" (
    echo [ИНФО] Устанавливаю зависимости...
    echo Это может занять 1-2 минуты...
    echo.
    call npm install
    if %ERRORLEVEL% NEQ 0 (
        echo.
        echo [ОШИБКА] Не удалось установить зависимости
        echo Попробуйте выполнить вручную: npm install
        echo.
        echo Нажмите любую клавишу для выхода...
        pause >nul
        exit /b 1
    )
    echo.
    echo [OK] Зависимости установлены
    echo.
) else (
    echo [OK] Зависимости уже установлены
    echo.
)

echo ========================================
echo   Запускаю сервер...
echo ========================================
echo.
echo Сервер будет доступен по адресу:
echo   http://localhost:3000
echo.
echo Проверка работы:
echo   http://localhost:3000/health
echo.
echo Для остановки нажмите Ctrl+C
echo.
echo ========================================
echo.
echo [ИНФО] Ожидаю запуска сервера...
echo.

REM Проверка порта перед запуском
echo [ИНФО] Проверяю порт 3000...
netstat -an | findstr ":3000" >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    echo [ПРЕДУПРЕЖДЕНИЕ] Порт 3000 уже занят!
    echo.
    echo Закройте программу, использующую порт 3000, или измените порт.
    echo.
    echo Нажмите любую клавишу для выхода...
    pause >nul
    exit /b 1
)
echo [OK] Порт 3000 свободен
echo.

REM Запуск сервера с обработкой ошибок
echo [ИНФО] Запускаю сервер...
echo.
call npm start 2>&1
set EXIT_CODE=%ERRORLEVEL%

echo.
echo ========================================
if %EXIT_CODE% EQU 0 (
    echo [ИНФО] Сервер остановлен нормально
) else (
    echo [ОШИБКА] Сервер завершился с ошибкой (код: %EXIT_CODE%)
    echo.
    echo Возможные причины:
    echo - Порт 3000 уже занят другим приложением
    echo - Ошибка в коде сервера
    echo - Проблемы с зависимостями
    echo - Отсутствуют необходимые файлы
    echo.
    echo Проверьте логи выше для деталей.
    echo.
    echo Попробуйте запустить вручную:
    echo   node webhook-server-complete.js
)
echo ========================================
echo.
echo Нажмите любую клавишу для выхода...
pause >nul
if %EXIT_CODE% NEQ 0 exit /b %EXIT_CODE%
