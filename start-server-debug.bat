@echo off
chcp 65001 >nul
title Savvy AI Webhook Server - DEBUG MODE
color 0E

echo ========================================
echo   ЗАПУСК С ОТЛАДКОЙ
echo ========================================
echo.

cd /d "%~dp0"
echo [DEBUG] Текущая папка: %CD%
echo.

REM Проверка Node.js
echo [DEBUG] Проверка Node.js...
where node >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo [ОШИБКА] Node.js не найден!
    echo.
    pause
    exit /b 1
)
node --version
echo [OK] Node.js найден
echo.

REM Проверка npm
echo [DEBUG] Проверка npm...
where npm >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo [ОШИБКА] npm не найден!
    echo.
    pause
    exit /b 1
)
npm --version
echo [OK] npm найден
echo.

REM Проверка файлов
echo [DEBUG] Проверка файлов...
if not exist "package.json" (
    echo [ОШИБКА] package.json не найден!
    echo.
    pause
    exit /b 1
)
echo [OK] package.json найден

if not exist "webhook-server-complete.js" (
    echo [ОШИБКА] webhook-server-complete.js не найден!
    echo.
    pause
    exit /b 1
)
echo [OK] webhook-server-complete.js найден
echo.

REM Проверка зависимостей
echo [DEBUG] Проверка зависимостей...
if not exist "node_modules" (
    echo [ИНФО] node_modules не найден, устанавливаю...
    call npm install
    if %ERRORLEVEL% NEQ 0 (
        echo [ОШИБКА] Ошибка при установке зависимостей!
        echo.
        pause
        exit /b 1
    )
    echo [OK] Зависимости установлены
) else (
    echo [OK] node_modules найден
)
echo.

REM Проверка express
echo [DEBUG] Проверка express...
if not exist "node_modules\express" (
    echo [ОШИБКА] express не установлен!
    echo Попытка установить...
    call npm install express
    if %ERRORLEVEL% NEQ 0 (
        echo [ОШИБКА] Не удалось установить express!
        echo.
        pause
        exit /b 1
    )
)
echo [OK] express найден
echo.

REM Проверка cors
echo [DEBUG] Проверка cors...
if not exist "node_modules\cors" (
    echo [ОШИБКА] cors не установлен!
    echo Попытка установить...
    call npm install cors
    if %ERRORLEVEL% NEQ 0 (
        echo [ОШИБКА] Не удалось установить cors!
        echo.
        pause
        exit /b 1
    )
)
echo [OK] cors найден
echo.

REM Проверка порта
echo [DEBUG] Проверка порта 3000...
netstat -an | findstr ":3000" >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    echo [ПРЕДУПРЕЖДЕНИЕ] Порт 3000 занят!
    echo.
    echo Список процессов на порту 3000:
    netstat -ano | findstr ":3000"
    echo.
    echo Закройте программу или измените порт.
    echo.
    pause
    exit /b 1
)
echo [OK] Порт 3000 свободен
echo.

REM Запуск сервера напрямую через node
echo ========================================
echo   ЗАПУСК СЕРВЕРА
echo ========================================
echo.
echo [DEBUG] Запускаю: node webhook-server-complete.js
echo.
echo [ВАЖНО] Если сервер запустится успешно, вы увидите:
echo   "🚀 Savvy AI Webhook Server started"
echo.
echo Если увидите ошибку - скопируйте её полностью!
echo.
echo ========================================
echo.

REM Запуск с перехватом ошибок
node webhook-server-complete.js 2>&1
set EXIT_CODE=%ERRORLEVEL%

echo.
echo ========================================
echo [DEBUG] Сервер завершил работу
echo [DEBUG] Код выхода: %EXIT_CODE%
echo ========================================
echo.
if %EXIT_CODE% NEQ 0 (
    echo [ОШИБКА] Сервер завершился с ошибкой!
    echo.
    echo Проверьте сообщения об ошибках выше.
    echo.
    echo Возможные причины:
    echo - Порт 3000 занят
    echo - Ошибка в коде
    echo - Отсутствуют зависимости
    echo.
) else (
    echo [ИНФО] Сервер остановлен нормально (Ctrl+C)
)
echo.
echo Нажмите любую клавишу для выхода...
pause >nul
exit /b %EXIT_CODE%
