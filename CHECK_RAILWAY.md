# Проверка работы сервера на Railway

## ✅ Сервер запущен!

По логам видно, что сервер успешно запустился:
- ✅ Порт: 8080
- ✅ Все endpoints доступны
- ✅ Сервер работает

---

## Проверка работы

### 1. Проверьте health endpoint

Откройте в браузере:
```
https://avito-savvy-webhook-production.up.railway.app/health
```

**Должно показать:**
```json
{"status":"ok","timestamp":...,"storageSize":0,"uptime":...}
```

### 2. Проверьте корневой путь

Откройте:
```
https://avito-savvy-webhook-production.up.railway.app/
```

**Должно показать:**
```json
{
  "name": "Savvy AI Webhook Server",
  "version": "1.0.0",
  "status": "running",
  "endpoints": {...}
}
```

---

## Правильный URL для Savvy AI

**URL должен быть:**
```
https://avito-savvy-webhook-production.up.railway.app/webhook/savvy
```

**Важно:**
- ✅ Начинается с `https://`
- ✅ Заканчивается на `/webhook/savvy`
- ❌ НЕ должно быть просто `https://...railway.app` (без `/webhook/savvy`)

---

## Настройка в Savvy AI

1. **Войдите в Savvy AI** → Каналы → Персональный канал (API)

2. **В поле "URL Вебхука"** вставьте:
   ```
   https://avito-savvy-webhook-production.up.railway.app/webhook/savvy
   ```

3. **Нажмите "ПОДКЛЮЧИТЬ"**

4. **Нажмите "Тест вебхука"**

5. **Должно быть ✅** (зеленая галочка)

---

## Если все еще ошибка 404

### Проверьте логи HTTP запросов

1. В Railway откройте проект
2. Перейдите в **"HTTP Logs"** (HTTP логи)
3. Нажмите "Тест вебхука" в Savvy AI
4. Посмотрите, какой запрос пришел

**Что искать:**
- Метод: должен быть `POST`
- Путь: должен быть `/webhook/savvy`
- Статус: должен быть `200` (не 404)

---

## Обновление кода (если нужно)

Если нужно обновить код с улучшениями:

1. **Измените файлы** локально

2. **Загрузите на GitHub:**
   ```bash
   cd E:\avito_API
   git add .
   git commit -m "Update server code"
   git push
   ```

3. **Railway автоматически перезапустит** сервер

---

## Проверка после настройки

После правильной настройки URL в Savvy AI:

1. **В логах Railway** (HTTP Logs) должны появиться:
   ```
   [Webhook] Received request from Savvy AI
   [Webhook] ✅ Test request received and validated
   ```

2. **В Savvy AI** должно быть ✅ при тесте вебхука

---

## Готово! 🎉

Если все настроено правильно:
- ✅ Сервер работает на Railway
- ✅ URL правильный: `https://...railway.app/webhook/savvy`
- ✅ Тест вебхука проходит успешно

Теперь можно настраивать расширение Chrome!
