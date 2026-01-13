@echo off
chcp 65001 >nul
title Освобождение порта 3000
color 0C

echo ========================================
echo   Проверка порта 3000
echo ========================================
echo.

netstat -ano | findstr :3000
if errorlevel 1 (
    echo [OK] Порт 3000 свободен
    echo.
    pause
    exit /b 0
)

echo.
echo [НАЙДЕНО] Порт 3000 занят!
echo.
echo Список процессов на порту 3000:
netstat -ano | findstr :3000
echo.

echo ========================================
echo   Что делать:
echo ========================================
echo.
echo 1. Найдите PID (последний столбец в списке выше)
echo 2. Закройте процесс вручную через Диспетчер задач
echo    ИЛИ
echo 3. Нажмите любую клавишу для автоматического завершения
echo.

pause >nul

echo.
echo Завершаю процессы на порту 3000...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :3000') do (
    echo Завершаю процесс PID: %%a
    taskkill /F /PID %%a >nul 2>&1
)

echo.
echo [OK] Процессы завершены
echo Порт 3000 должен быть свободен
echo.
pause
