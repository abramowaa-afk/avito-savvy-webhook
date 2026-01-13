# Настройка вебхука для получения ответов от Savvy AI

## Зачем нужен вебхук?

Savvy AI отправляет ответы на ваши сообщения через вебхук (POST запросы). В браузерном расширении нельзя напрямую получать вебхуки, поэтому нужен внешний сервер.

## Варианты создания вебхука

### Вариант 1: Быстрое тестирование (webhook.site)

1. Откройте https://webhook.site
2. Скопируйте уникальный URL (например: `https://webhook.site/abc123-def456`)
3. Укажите этот URL в настройках Savvy AI
4. Проверьте, что запросы приходят

⚠️ **Ограничение:** webhook.site только для тестирования, не подходит для продакшена.

### Вариант 2: Простой Node.js сервер (рекомендуется)

#### Шаг 1: Установка зависимостей

```bash
npm init -y
npm install express
```

#### Шаг 2: Создание сервера

Скопируйте код из `webhook-server-example.js` или создайте свой сервер.

#### Шаг 3: Запуск локально

```bash
node webhook-server-example.js
```

Сервер запустится на `http://localhost:3000`

#### Шаг 4: Публикация в интернет

Используйте один из сервисов:

**ngrok (для тестирования):**
```bash
npm install -g ngrok
ngrok http 3000
```
Скопируйте публичный URL (например: `https://abc123.ngrok.io`)

**Railway (бесплатно):**
1. Зарегистрируйтесь на https://railway.app
2. Создайте новый проект
3. Подключите GitHub репозиторий
4. Railway автоматически задеплоит сервер

**Vercel:**
1. Зарегистрируйтесь на https://vercel.com
2. Установите Vercel CLI: `npm i -g vercel`
3. Запустите: `vercel`
4. Следуйте инструкциям

**Heroku:**
1. Зарегистрируйтесь на https://heroku.com
2. Установите Heroku CLI
3. Создайте приложение: `heroku create`
4. Задеплойте: `git push heroku main`

### Вариант 3: Python сервер (Flask)

```python
from flask import Flask, request, jsonify

app = Flask(__name__)

@app.route('/webhook/savvy', methods=['POST'])
def savvy_webhook():
    data = request.json
    print(f"Received from Savvy: {data}")
    
    # Обработка ответа от Savvy AI
    message_id = data.get('message_id')
    text = data.get('text')
    
    # TODO: Сохранить в БД или передать в расширение
    
    return jsonify({'status': 'ok'}), 200

if __name__ == '__main__':
    app.run(port=3000)
```

## Настройка в Savvy AI

1. Войдите в ваш бот Savvy AI
2. Перейдите в **Каналы** → **Персональный канал (API)**
3. В поле **"URL Вебхука"** вставьте ваш публичный URL:
   - Например: `https://your-server.com/webhook/savvy`
   - Или: `https://abc123.ngrok.io/webhook/savvy`
4. (Опционально) Установите секретное слово
5. Нажмите **"ПОДКЛЮЧИТЬ"**
6. Нажмите **"Тест вебхука"** для проверки

## Формат запросов от Savvy AI

Savvy AI отправляет POST запросы в следующем формате:

```json
{
  "api_version": 1,
  "message_id": "incoming_message_id",
  "chat_id": "chat_id_from_your_system",
  "text": "Ответ от Savvy AI",
  "attachments": [],
  "source": "Савви",
  "placeholders": {},
  "link": null,
  "message_sender": "employee",
  "client_name": "Имя клиента",
  "client_phone": "+79001234567"
}
```

## Передача ответов в расширение

После получения ответа от Savvy AI, нужно передать его в Chrome расширение. Варианты:

### Вариант A: API endpoint для polling

Расширение периодически проверяет ваш сервер:

```javascript
// В расширении
const response = await fetch('https://your-server.com/api/responses/MESSAGE_ID');
const data = await response.json();
```

### Вариант B: WebSocket (реальное время)

Используйте WebSocket для мгновенной передачи:

```javascript
// На сервере
const WebSocket = require('ws');
const wss = new WebSocket.Server({ port: 8080 });

// В расширении
const ws = new WebSocket('wss://your-server.com');
ws.onmessage = (event) => {
  const response = JSON.parse(event.data);
  // Обработать ответ
};
```

### Вариант C: Chrome Extension API (если сервер поддерживает)

Сервер может отправлять данные напрямую в расширение через Chrome Extension API (требует дополнительной настройки).

## Безопасность

1. **Используйте HTTPS** для продакшена
2. **Проверяйте секретное слово** в каждом запросе
3. **Валидируйте данные** от Savvy AI
4. **Ограничьте доступ** к API endpoints

## Пример полного потока

1. Пользователь получает сообщение в Avito
2. Расширение отправляет сообщение в Savvy AI через API
3. Savvy AI обрабатывает сообщение
4. Savvy AI отправляет ответ на ваш вебхук
5. Ваш сервер получает ответ
6. Сервер сохраняет ответ (БД/файл)
7. Расширение получает ответ через API или WebSocket
8. Расширение отправляет ответ в Avito

## Troubleshooting

**Проблема:** Вебхук не получает запросы
- Проверьте, что URL публично доступен
- Проверьте логи сервера
- Используйте "Тест вебхука" в Savvy AI

**Проблема:** Запросы приходят, но расширение не получает ответы
- Проверьте, что сервер сохраняет ответы
- Проверьте API endpoint для получения ответов
- Проверьте логи расширения (DevTools → Console)

**Проблема:** Ошибка 401 (Invalid secret)
- Проверьте, что секретное слово совпадает в Savvy AI и на сервере
