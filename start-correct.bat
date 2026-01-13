@echo off
E:
cd E:\avito_API
echo Текущая папка: %CD%
echo.

REM Проверка и установка зависимостей
if not exist "node_modules" (
    echo [ИНФО] Устанавливаю зависимости...
    echo Это может занять 1-2 минуты...
    echo.
    call npm install
    if errorlevel 1 (
        echo [ОШИБКА] Не удалось установить зависимости!
        echo.
        pause
        exit /b 1
    )
    echo [OK] Зависимости установлены
    echo.
)

echo ========================================
echo   Запускаю сервер...
echo ========================================
echo.
echo Сервер будет доступен: http://localhost:3000
echo Для остановки нажмите Ctrl+C
echo.
echo ========================================
echo.

node webhook-server-complete.js

echo.
echo Сервер остановлен.
pause
