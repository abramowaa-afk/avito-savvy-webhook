// webhook-server-example.js
// Пример простого вебхук-сервера для получения ответов от Savvy AI
// Запуск: node webhook-server-example.js
// Или используйте: npm install express && node webhook-server-example.js

const express = require('express');
const app = express();
const PORT = process.env.PORT || 3000;

// Middleware для парсинга JSON
app.use(express.json());

// Секретное слово для проверки запросов (опционально, но рекомендуется)
const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET || 'your-secret-word';

/**
 * Валидация секретного слова из запроса
 */
function validateSecret(req) {
  // Savvy AI может передавать секрет в разных местах
  const secret = req.headers['x-webhook-secret'] || 
                req.body.secret || 
                req.query.secret;
  return secret === WEBHOOK_SECRET;
}

/**
 * Главный endpoint для получения вебхуков от Savvy AI
 * Согласно документации: https://docs.suvvy.ai/ru/kanaly/personalnyi-kanal-api/poluchenie-soobshenii
 */
app.post('/webhook/savvy', async (req, res) => {
  try {
    console.log('[Webhook] Received request from Savvy AI');
    console.log('[Webhook] Headers:', req.headers);
    console.log('[Webhook] Body:', JSON.stringify(req.body, null, 2));
    
    // Проверка секретного слова (если настроено)
    if (WEBHOOK_SECRET && !validateSecret(req)) {
      console.warn('[Webhook] Invalid secret, rejecting request');
      return res.status(401).json({ error: 'Invalid secret' });
    }
    
    // Формат запроса от Savvy AI согласно документации
    const {
      api_version,
      message_id,
      chat_id,
      text,
      attachments = [],
      source,
      placeholders = {},
      link,
      message_sender,
      client_name,
      client_phone
    } = req.body;
    
    // Проверка обязательных полей
    if (!api_version || !message_id || !chat_id) {
      console.error('[Webhook] Missing required fields');
      return res.status(400).json({ error: 'Missing required fields' });
    }
    
    // Обработка тестового запроса
    if (req.body.type === 'test_request') {
      console.log('[Webhook] Test request received');
      return res.status(200).json({ 
        status: 'ok', 
        message: 'Webhook is working correctly' 
      });
    }
    
    // Это ответ от Savvy AI на наше сообщение
    console.log('[Webhook] Response from Savvy AI:', {
      messageId: message_id,
      chatId: chat_id,
      text: text,
      source: source
    });
    
    // Здесь нужно передать ответ в Chrome расширение
    // Варианты:
    // 1. Сохранить в базу данных и расширение будет проверять через API
    // 2. Использовать WebSocket для реального времени
    // 3. Использовать Firebase/Realtime DB
    
    // Пример: сохраняем в файл или БД
    // В реальном проекте используйте базу данных (MongoDB, PostgreSQL и т.д.)
    const responseData = {
      messageId: message_id,
      chatId: chat_id,
      text: text,
      timestamp: Date.now(),
      source: source,
      clientName: client_name,
      clientPhone: client_phone
    };
    
    // TODO: Сохранить responseData в базу данных или файл
    // TODO: Уведомить расширение о новом ответе (через API endpoint или WebSocket)
    
    // Для примера просто логируем
    console.log('[Webhook] Response data:', responseData);
    
    // Возвращаем успешный ответ Savvy AI (обязательно в течение 20 секунд)
    res.status(200).json({ 
      status: 'ok',
      message: 'Response received and processed'
    });
    
  } catch (error) {
    console.error('[Webhook] Error processing webhook:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * API endpoint для получения ответов расширением
 * Расширение будет периодически проверять этот endpoint
 */
app.get('/api/responses/:messageId', async (req, res) => {
  try {
    const { messageId } = req.params;
    
    // TODO: Получить ответ из базы данных по messageId
    // const response = await db.getResponse(messageId);
    
    // Пока возвращаем заглушку
    res.status(404).json({ error: 'Response not found' });
  } catch (error) {
    console.error('[API] Error getting response:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * Health check endpoint
 */
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', timestamp: Date.now() });
});

// Запуск сервера
app.listen(PORT, () => {
  console.log(`[Webhook Server] Server running on port ${PORT}`);
  console.log(`[Webhook Server] Webhook URL: http://localhost:${PORT}/webhook/savvy`);
  console.log(`[Webhook Server] Health check: http://localhost:${PORT}/health`);
  console.log(`[Webhook Server] ⚠️  Для продакшена используйте публичный URL (ngrok, Railway, Heroku и т.д.)`);
});

// Обработка ошибок
process.on('unhandledRejection', (error) => {
  console.error('[Webhook Server] Unhandled rejection:', error);
});
