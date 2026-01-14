// webhook-server-complete.js
// Полнофункциональный вебхук-сервер для получения ответов от Savvy AI
// Включает API для получения ответов расширением Chrome
// 
// Запуск:
//   npm install express cors
//   node webhook-server-complete.js
//
// Для продакшена используйте Railway, Vercel, Heroku и т.д.

const express = require('express');
const cors = require('cors');
const app = express();
const PORT = process.env.PORT || 3000;

// В памяти хранилище (для продакшена используйте БД: MongoDB, PostgreSQL и т.д.)
const responsesStorage = new Map(); // messageId -> response data
const MAX_STORAGE_AGE = 24 * 60 * 60 * 1000; // 24 часа

// Middleware
app.use(cors()); // Разрешаем запросы от расширения Chrome
app.use(express.json());

// Секретное слово для проверки запросов от Savvy AI
// Если не установлено, проверка секрета отключена
const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET || null;

// Очистка старых ответов (каждый час)
setInterval(() => {
  const now = Date.now();
  for (const [messageId, data] of responsesStorage.entries()) {
    if (now - data.timestamp > MAX_STORAGE_AGE) {
      responsesStorage.delete(messageId);
    }
  }
}, 60 * 60 * 1000);

/**
 * Валидация секретного слова
 */
function validateSecret(req) {
  // Если секрет не настроен, пропускаем проверку
  if (!WEBHOOK_SECRET) {
    return true;
  }
  
  const secret = req.headers['x-webhook-secret'] || 
                req.headers['x-secret'] ||
                req.body.secret || 
                req.query.secret;
  
  return secret === WEBHOOK_SECRET;
}

/**
 * Главный endpoint для получения вебхуков от Savvy AI
 * POST /webhook/savvy
 */
app.post('/webhook/savvy', async (req, res) => {
  try {
    console.log('[Webhook] Received request from Savvy AI');
    console.log('[Webhook] Method:', req.method);
    console.log('[Webhook] Path:', req.path);
    console.log('[Webhook] Headers:', JSON.stringify(req.headers, null, 2));
    console.log('[Webhook] Body:', JSON.stringify(req.body, null, 2));
    
    // Обработка тестового запроса (проверяем ДО проверки секрета)
    const isTestRequest = req.body.type === 'test_request' || 
                         req.body.event_type === 'test_request' || 
                         req.body.source === 'test' ||
                         req.path.includes('test');
    
    if (isTestRequest) {
      console.log('[Webhook] ✅ Test request received');
      return res.status(200).json({ 
        status: 'ok', 
        message: 'Webhook is working correctly',
        timestamp: Date.now(),
        test: true
      });
    }
    
    // Проверка секретного слова (только для реальных запросов, не тестовых)
    // Если секрет не настроен (по умолчанию 'your-secret-word'), пропускаем проверку
    if (WEBHOOK_SECRET && WEBHOOK_SECRET !== 'your-secret-word') {
      if (!validateSecret(req)) {
        console.warn('[Webhook] Invalid secret, rejecting request');
        return res.status(401).json({ error: 'Invalid secret' });
      }
    } else {
      console.log('[Webhook] Secret not configured, skipping validation');
    }
    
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
      return res.status(400).json({ error: 'Missing required fields: api_version, message_id, chat_id' });
    }
    
    // Это ответ от Savvy AI на наше сообщение
    console.log('[Webhook] ✅ Response from Savvy AI received:', {
      messageId: message_id,
      chatId: chat_id,
      text: text?.substring(0, 100) + (text?.length > 100 ? '...' : ''),
      source: source
    });
    
    // Сохраняем ответ для получения расширением
    const responseData = {
      messageId: message_id,
      chatId: chat_id,
      text: text || '',
      attachments: attachments,
      timestamp: Date.now(),
      source: source || 'Savvy AI',
      clientName: client_name,
      clientPhone: client_phone,
      link: link
    };
    
    // Сохраняем в хранилище
    responsesStorage.set(message_id, responseData);
    
    // Также сохраняем по chat_id для поиска последнего ответа
    if (chat_id) {
      responsesStorage.set(`chat_${chat_id}`, responseData);
    }
    
    console.log('[Webhook] Response saved, messageId:', message_id);
    console.log('[Webhook] Total responses in storage:', responsesStorage.size);
    
    // Возвращаем успешный ответ Savvy AI (обязательно в течение 20 секунд)
    res.status(200).json({ 
      status: 'ok',
      message: 'Response received and saved',
      messageId: message_id
    });
    
  } catch (error) {
    console.error('[Webhook] ❌ Error processing webhook:', error);
    res.status(500).json({ error: 'Internal server error', message: error.message });
  }
});

/**
 * API endpoint для получения ответа по messageId
 * GET /api/responses/:messageId
 * Используется расширением Chrome для получения ответов
 */
app.get('/api/responses/:messageId', async (req, res) => {
  try {
    const { messageId } = req.params;
    
    const response = responsesStorage.get(messageId);
    
    if (!response) {
      return res.status(404).json({ 
        error: 'Response not found',
        messageId: messageId
      });
    }
    
    // Проверяем возраст ответа
    const age = Date.now() - response.timestamp;
    if (age > MAX_STORAGE_AGE) {
      responsesStorage.delete(messageId);
      return res.status(404).json({ 
        error: 'Response expired',
        messageId: messageId
      });
    }
    
    console.log('[API] Response retrieved for messageId:', messageId);
    
    res.status(200).json({
      success: true,
      response: response
    });
    
  } catch (error) {
    console.error('[API] Error getting response:', error);
    res.status(500).json({ error: 'Internal server error', message: error.message });
  }
});

/**
 * API endpoint для получения последнего ответа по chatId
 * GET /api/responses/chat/:chatId
 */
app.get('/api/responses/chat/:chatId', async (req, res) => {
  try {
    const { chatId } = req.params;
    
    const response = responsesStorage.get(`chat_${chatId}`);
    
    if (!response) {
      return res.status(404).json({ 
        error: 'Response not found for this chat',
        chatId: chatId
      });
    }
    
    res.status(200).json({
      success: true,
      response: response
    });
    
  } catch (error) {
    console.error('[API] Error getting chat response:', error);
    res.status(500).json({ error: 'Internal server error', message: error.message });
  }
});

/**
 * API endpoint для получения списка всех ответов (для отладки)
 * GET /api/responses
 */
app.get('/api/responses', (req, res) => {
  try {
    const responses = Array.from(responsesStorage.entries())
      .filter(([key]) => !key.startsWith('chat_')) // Исключаем chat_ ключи
      .map(([messageId, data]) => ({
        messageId,
        chatId: data.chatId,
        text: data.text?.substring(0, 50) + '...',
        timestamp: data.timestamp,
        age: Date.now() - data.timestamp
      }));
    
    res.status(200).json({
      success: true,
      count: responses.length,
      responses: responses
    });
  } catch (error) {
    console.error('[API] Error getting responses list:', error);
    res.status(500).json({ error: 'Internal server error', message: error.message });
  }
});

/**
 * Удаление ответа после использования
 * DELETE /api/responses/:messageId
 */
app.delete('/api/responses/:messageId', (req, res) => {
  try {
    const { messageId } = req.params;
    const deleted = responsesStorage.delete(messageId);
    
    if (deleted) {
      res.status(200).json({ success: true, message: 'Response deleted' });
    } else {
      res.status(404).json({ error: 'Response not found' });
    }
  } catch (error) {
    console.error('[API] Error deleting response:', error);
    res.status(500).json({ error: 'Internal server error', message: error.message });
  }
});

/**
 * Health check endpoint
 * GET /health
 */
app.get('/health', (req, res) => {
  res.status(200).json({ 
    status: 'ok', 
    timestamp: Date.now(),
    storageSize: responsesStorage.size,
    uptime: process.uptime()
  });
});

/**
 * Информация о сервере
 * GET /
 */
app.get('/', (req, res) => {
  res.status(200).json({
    name: 'Savvy AI Webhook Server',
    version: '1.0.0',
    status: 'running',
    port: PORT,
    endpoints: {
      webhook: 'POST /webhook/savvy',
      getResponse: 'GET /api/responses/:messageId',
      getChatResponse: 'GET /api/responses/chat/:chatId',
      listResponses: 'GET /api/responses',
      deleteResponse: 'DELETE /api/responses/:messageId',
      health: 'GET /health'
    },
    storage: {
      size: responsesStorage.size,
      maxAge: MAX_STORAGE_AGE
    },
    timestamp: Date.now()
  });
});

/**
 * Обработка всех несуществующих маршрутов (для отладки)
 */
app.use((req, res) => {
  console.log('[Server] 404 - Route not found:', req.method, req.path);
  res.status(404).json({
    error: 'Route not found',
    method: req.method,
    path: req.path,
    availableEndpoints: {
      webhook: 'POST /webhook/savvy',
      health: 'GET /health',
      api: 'GET /api/responses/:messageId'
    }
  });
});

// Запуск сервера
app.listen(PORT, () => {
  console.log('='.repeat(50));
  console.log('🚀 Savvy AI Webhook Server started');
  console.log('='.repeat(50));
  console.log(`📍 Local URL: http://localhost:${PORT}`);
  console.log(`🔗 Webhook URL: http://localhost:${PORT}/webhook/savvy`);
  console.log(`📡 API URL: http://localhost:${PORT}/api/responses/:messageId`);
  console.log(`❤️  Health check: http://localhost:${PORT}/health`);
  console.log('='.repeat(50));
  console.log('⚠️  Для продакшена:');
  console.log('   1. Используйте ngrok: ngrok http ' + PORT);
  console.log('   2. Или задеплойте на Railway/Vercel/Heroku');
  console.log('   3. Укажите публичный URL в Savvy AI');
  console.log('='.repeat(50));
});

// Обработка ошибок
process.on('unhandledRejection', (error) => {
  console.error('[Server] ❌ Unhandled rejection:', error);
});

process.on('uncaughtException', (error) => {
  console.error('[Server] ❌ Uncaught exception:', error);
  process.exit(1);
});
