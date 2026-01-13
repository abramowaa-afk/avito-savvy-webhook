@echo off
chcp 65001
title Webhook Server
cd /d E:\avito_API
echo Starting server...
echo.
node webhook-server-complete.js
echo.
echo Server stopped. Press any key to exit...
pause
