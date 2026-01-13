// background.js
// Service Worker для Chrome Extension (Manifest V3)
// Управляет авторизацией, сессией, перехватом запросов и проксированием данных

console.log('[AvitoAPI] Background service worker started');

// ===========================
// State Management
// ===========================

let avitoSession = {
  isAuthenticated: false,
  cookies: {},
  csrfToken: null,
  userId: null,
  lastUpdate: null
};

// ===========================
// Cookie Management
// ===========================

/**
 * Получить все cookies для домена Avito
 */
async function getAvitoCookies() {
  try {
    const cookies = await chrome.cookies.getAll({ domain: 'avito.ru' });
    const cookieMap = {};
    
    cookies.forEach(cookie => {
      cookieMap[cookie.name] = cookie.value;
      
      // Извлекаем CSRF токен из cookies
      if (cookie.name === 'csrf-token' || cookie.name === '_csrf_token' || cookie.name.includes('csrf')) {
        avitoSession.csrfToken = cookie.value;
      }
      
      // Извлекаем user ID если есть
      if (cookie.name === 'user_id' || cookie.name === 'uid' || cookie.name.includes('user')) {
        avitoSession.userId = cookie.value;
      }
    });
    
    avitoSession.cookies = cookieMap;
    avitoSession.lastUpdate = Date.now();
    
    console.log('[AvitoAPI] Cookies updated:', Object.keys(cookieMap).length, 'cookies');
    return cookieMap;
  } catch (error) {
    console.error('[AvitoAPI] Error getting cookies:', error);
    return {};
  }
}

/**
 * Получить cookie по имени
 */
async function getCookie(name) {
  try {
    const cookie = await chrome.cookies.get({
      url: 'https://www.avito.ru',
      name: name
    });
    return cookie ? cookie.value : null;
  } catch (error) {
    console.error(`[AvitoAPI] Error getting cookie ${name}:`, error);
    return null;
  }
}

/**
 * Установить cookie
 */
async function setCookie(name, value, domain = '.avito.ru') {
  try {
    await chrome.cookies.set({
      url: 'https://www.avito.ru',
      name: name,
      value: value,
      domain: domain,
      path: '/',
      secure: true,
      sameSite: 'lax'
    });
    return true;
  } catch (error) {
    console.error(`[AvitoAPI] Error setting cookie ${name}:`, error);
    return false;
  }
}

// ===========================
// Authentication
// ===========================

/**
 * Проверить, авторизован ли пользователь
 * Проверяет cookies и также может проверить через открытую вкладку Avito
 */
async function checkAuthentication() {
  try {
    // Обновляем cookies
    await getAvitoCookies();
    
    // Проверяем наличие важных cookies
    const sessionCookie = await getCookie('sessionid') || 
                         await getCookie('auth_token') ||
                         await getCookie('avito_session') ||
                         await getCookie('session');
    
    const userCookie = await getCookie('user_id') || 
                      await getCookie('uid') ||
                      await getCookie('avito_user_id');
    
    // Проверяем наличие любых cookies от Avito (если их много, вероятно авторизован)
    const allCookies = await chrome.cookies.getAll({ domain: 'avito.ru' });
    const hasManyCookies = allCookies.length > 3;
    
    if (sessionCookie || userCookie || hasManyCookies) {
      avitoSession.isAuthenticated = true;
      console.log('[AvitoAPI] User is authenticated (cookies found)');
      return true;
    }
    
    // Дополнительная проверка через открытую вкладку Avito
    try {
      const tabs = await chrome.tabs.query({ url: 'https://www.avito.ru/*' });
      if (tabs.length > 0) {
        const tabId = tabs[0].id;
        const results = await chrome.scripting.executeScript({
          target: { tabId: tabId },
          func: () => {
            // Проверяем наличие элементов, указывающих на авторизацию
            const profileLink = document.querySelector('a[href*="/profile"]') ||
                               document.querySelector('[data-marker*="profile"]') ||
                               document.querySelector('.header-user-menu');
            return !!profileLink;
          }
        });
        
        if (results && results[0] && results[0].result) {
          avitoSession.isAuthenticated = true;
          await getAvitoCookies();
          console.log('[AvitoAPI] User is authenticated (detected on page)');
          return true;
        }
      }
    } catch (tabError) {
      console.debug('[AvitoAPI] Could not check via tab:', tabError);
    }
    
    avitoSession.isAuthenticated = false;
    console.log('[AvitoAPI] User is not authenticated');
    return false;
  } catch (error) {
    console.error('[AvitoAPI] Error checking authentication:', error);
    return false;
  }
}

/**
 * Получить CSRF токен через content script на странице логина
 */
async function getCSRFTokenFromPage() {
  try {
    // Открываем или находим вкладку с логином
    let tabs = await chrome.tabs.query({ url: 'https://www.avito.ru/profile/login*' });
    
    if (tabs.length === 0) {
      // Создаем новую вкладку
      const tab = await chrome.tabs.create({ url: 'https://www.avito.ru/profile/login', active: false });
      tabs = [tab];
      
      // Ждем загрузки страницы
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
    
    const tabId = tabs[0].id;
    
    // Выполняем скрипт для извлечения CSRF токена
    const results = await chrome.scripting.executeScript({
      target: { tabId: tabId },
      func: () => {
        // Пробуем разные способы получения CSRF токена
        let csrfToken = null;
        
        // 1. Из meta тега
        const metaTag = document.querySelector('meta[name="csrf-token"]') || 
                       document.querySelector('meta[name="_csrf"]') ||
                       document.querySelector('meta[property="csrf-token"]');
        if (metaTag) {
          csrfToken = metaTag.getAttribute('content');
        }
        
        // 2. Из data-атрибута body или html
        if (!csrfToken) {
          csrfToken = document.body?.dataset?.csrfToken || 
                     document.body?.dataset?.csrf ||
                     document.documentElement?.dataset?.csrfToken;
        }
        
        // 3. Из формы логина
        if (!csrfToken) {
          const form = document.querySelector('form[action*="login"]') || 
                      document.querySelector('form');
          if (form) {
            const input = form.querySelector('input[name*="csrf"]') ||
                         form.querySelector('input[name*="token"]') ||
                         form.querySelector('input[type="hidden"]');
            if (input) {
              csrfToken = input.value;
            }
          }
        }
        
        // 4. Из window объекта (если есть)
        if (!csrfToken && window.__CSRF_TOKEN__) {
          csrfToken = window.__CSRF_TOKEN__;
        }
        
        // 5. Из cookies (если доступны через document.cookie)
        if (!csrfToken) {
          const cookies = document.cookie.split(';');
          for (const cookie of cookies) {
            const [name, value] = cookie.trim().split('=');
            if (name && (name.includes('csrf') || name.includes('token'))) {
              csrfToken = value;
              break;
            }
          }
        }
        
        return csrfToken;
      }
    });
    
    const csrfToken = results && results[0] && results[0].result ? results[0].result : null;
    
    return csrfToken;
  } catch (error) {
    console.error('[AvitoAPI] Error getting CSRF token from page:', error);
    return null;
  }
}

/**
 * Авторизация через логин и пароль
 * Использует content script для получения CSRF токена
 */
async function loginAvito(username, password) {
  try {
    console.log('[AvitoAPI] Attempting login for:', username);
    
    // Получаем CSRF токен через content script
    let csrfToken = await getCSRFTokenFromPage();
    
    // Если не получили через content script, пробуем из cookies
    if (!csrfToken) {
      csrfToken = await getCookie('csrf-token') || 
                  await getCookie('_csrf_token') ||
                  await getCookie('csrf');
      console.log('[AvitoAPI] CSRF from cookies:', csrfToken ? 'found' : 'not found');
    }
    
    // Если все еще нет токена, пробуем получить через fetch
    if (!csrfToken) {
      try {
        const loginPageResponse = await fetch('https://www.avito.ru/profile/login', {
          method: 'GET',
          credentials: 'include'
        });
        
        const loginPageText = await loginPageResponse.text();
        
        // Различные паттерны для поиска CSRF токена
        const patterns = [
          /name=["']csrf-token["']\s+content=["']([^"']+)["']/i,
          /name=["']_csrf["']\s+content=["']([^"']+)["']/i,
          /csrf[_-]token["']?\s*[:=]\s*["']([^"']+)/i,
          /"csrfToken"\s*:\s*"([^"]+)"/i,
          /csrf_token["']?\s*[:=]\s*["']([^"']+)/i
        ];
        
        for (const pattern of patterns) {
          const match = loginPageText.match(pattern);
          if (match && match[1]) {
            csrfToken = match[1];
            break;
          }
        }
      } catch (fetchError) {
        console.warn('[AvitoAPI] Could not fetch login page:', fetchError);
      }
    }
    
    if (!csrfToken) {
      console.warn('[AvitoAPI] CSRF token not found, attempting login without it');
      // Продолжаем без токена - возможно, Avito не требует его для этого endpoint
    }
    
    // Подготавливаем данные для отправки
    const loginData = new URLSearchParams();
    loginData.append('login', username);
    loginData.append('password', password);
    
    // Добавляем CSRF токен если есть
    if (csrfToken) {
      loginData.append('csrf-token', csrfToken);
      loginData.append('_csrf', csrfToken);
    }
    
    // Выполняем POST запрос на авторизацию
    // Пробуем разные возможные endpoints
    const loginEndpoints = [
      'https://www.avito.ru/profile/login',
      'https://www.avito.ru/api/v1/account/login',
      'https://www.avito.ru/api/auth/login'
    ];
    
    let loginResponse = null;
    let lastError = null;
    
    for (const endpoint of loginEndpoints) {
      try {
        loginResponse = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'Referer': 'https://www.avito.ru/profile/login',
            'Origin': 'https://www.avito.ru',
            ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {})
          },
          credentials: 'include',
          body: loginData,
          redirect: 'manual' // Не следовать редиректам автоматически
        });
        
        // Если получили редирект или успешный ответ, выходим из цикла
        if (loginResponse.status === 200 || loginResponse.status === 302 || loginResponse.status === 301) {
          break;
        }
      } catch (error) {
        lastError = error;
        console.warn(`[AvitoAPI] Failed to login via ${endpoint}:`, error);
        continue;
      }
    }
    
    if (!loginResponse) {
      throw new Error(lastError?.message || 'All login endpoints failed');
    }
    
    // Проверяем результат
    const responseText = await loginResponse.text().catch(() => '');
    const isSuccess = loginResponse.ok || 
                     loginResponse.status === 302 || 
                     loginResponse.status === 301 ||
                     responseText.includes('profile') ||
                     responseText.includes('dashboard');
    
    if (isSuccess) {
      // Обновляем cookies после успешной авторизации
      await getAvitoCookies();
      avitoSession.isAuthenticated = true;
      if (csrfToken) {
        avitoSession.csrfToken = csrfToken;
      }
      
      // Сохраняем в storage
      await chrome.storage.local.set({
        avitoSession: avitoSession,
        credentials: { username: username } // Пароль НЕ сохраняем!
      });
      
      console.log('[AvitoAPI] Login successful');
      return { success: true, session: avitoSession };
    } else {
      // Пробуем проверить, авторизованы ли мы (возможно, уже были авторизованы)
      const authCheck = await checkAuthentication();
      if (authCheck) {
        console.log('[AvitoAPI] Already authenticated');
        return { success: true, session: avitoSession };
      }
      
      throw new Error(`Login failed: ${loginResponse.status} - ${responseText.substring(0, 200)}`);
    }
  } catch (error) {
    console.error('[AvitoAPI] Login error:', error);
    return { success: false, error: error.message };
  }
}

// ===========================
// API Request Interception & Proxying
// ===========================

/**
 * Перехват запросов к Avito API
 */
chrome.webRequest.onBeforeSendHeaders.addListener(
  async (details) => {
    // Обновляем cookies перед каждым запросом
    await getAvitoCookies();
    
    // Добавляем необходимые headers
    const headers = details.requestHeaders || [];
    
    // Добавляем CSRF токен если есть
    if (avitoSession.csrfToken) {
      const hasCsrf = headers.some(h => 
        h.name.toLowerCase() === 'x-csrf-token' || 
        h.name.toLowerCase() === 'csrf-token'
      );
      
      if (!hasCsrf) {
        headers.push({
          name: 'X-CSRF-Token',
          value: avitoSession.csrfToken
        });
      }
    }
    
    // Убеждаемся, что cookies включены
    const hasCookieHeader = headers.some(h => h.name.toLowerCase() === 'cookie');
    if (!hasCookieHeader && Object.keys(avitoSession.cookies).length > 0) {
      const cookieString = Object.entries(avitoSession.cookies)
        .map(([name, value]) => `${name}=${value}`)
        .join('; ');
      headers.push({
        name: 'Cookie',
        value: cookieString
      });
    }
    
    return { requestHeaders: headers };
  },
  {
    urls: ['https://www.avito.ru/*', 'https://*.avito.ru/*']
  },
  ['blocking', 'requestHeaders']
);

/**
 * Перехват ответов от Avito API для проксирования
 */
chrome.webRequest.onCompleted.addListener(
  async (details) => {
    // Проксируем только API запросы (не статические ресурсы)
    if (details.url.includes('/api/') || 
        details.url.includes('/v1/') || 
        details.url.includes('/v2/') ||
        details.type === 'xmlhttprequest') {
      
      try {
        // Получаем тело ответа (если возможно)
        const response = await fetch(details.url, {
          method: 'GET',
          credentials: 'include'
        });
        
        if (response.ok) {
          const data = await response.json().catch(() => null);
          
          if (data) {
            // Проксируем данные в Savvy AI или другой сервис
            await proxyToSavvyAI(details.url, data, details);
          }
        }
      } catch (error) {
        console.error('[AvitoAPI] Error proxying request:', error);
      }
    }
  },
  {
    urls: ['https://www.avito.ru/*', 'https://*.avito.ru/*']
  }
);

/**
 * Генерация уникального ID для сообщения
 */
function generateMessageId() {
  return `avito_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
}

/**
 * Генерация уникального ID для чата на основе URL
 */
function generateChatId(url) {
  // Извлекаем ID чата из URL или генерируем на основе URL
  const urlMatch = url.match(/\/chat\/(\d+)/) || url.match(/chat_id=(\d+)/) || url.match(/\/messages\/(\d+)/);
  if (urlMatch) {
    return `avito_chat_${urlMatch[1]}`;
  }
  // Если не нашли, используем хеш от URL
  return `avito_chat_${btoa(url).replace(/[^a-zA-Z0-9]/g, '').substring(0, 20)}`;
}

/**
 * Отправка сообщения в Savvy AI для генерации ответа
 * Согласно документации: https://docs.suvvy.ai/ru/kanaly/personalnyi-kanal-api/otpravka-soobshenii
 * 
 * @param {string} messageText - Текст входящего сообщения из Avito
 * @param {object} context - Дополнительный контекст (URL, timestamp, chatId, messageId и т.д.)
 * @returns {Promise<string>} - Сгенерированный ответ от Savvy AI (через вебхук или polling)
 */
async function sendMessageToSavvyAI(messageText, context = {}) {
  try {
    // Получаем настройки Savvy AI из storage
    const settings = await chrome.storage.local.get([
      'savvyAIToken',
      'savvyAIWebhookUrl',
      'savvyAISecret',
      'savvyAIChatId',
      'savvyAIClientName',
      'savvyAIClientPhone'
    ]);
    
    if (!settings.savvyAIToken) {
      console.warn('[AvitoAPI] Savvy AI token not configured');
      return null;
    }
    
    // API endpoint для отправки сообщений в Savvy AI
    // Согласно документации: https://docs.suvvy.ai/ru/kanaly/personalnyi-kanal-api/otpravka-soobshenii
    const savvyAIEndpoint = 'https://api.suvvy.ai/api/webhook/custom/message';
    
    // Генерируем уникальные ID
    const messageId = context.messageId || generateMessageId();
    const chatId = context.chatId || settings.savvyAIChatId || generateChatId(context.url || '');
    
    // Формируем payload согласно официальной документации Savvy AI
    const payload = {
      api_version: 1,
      message_id: messageId,
      chat_id: chatId,
      text: messageText,
      message_sender: 'customer', // Сообщение от клиента Avito
      source: settings.savvyAIClientName || 'Клиент из Avito',
      ...(context.clientName ? { client_name: context.clientName } : {}),
      ...(context.clientPhone ? { client_phone: context.clientPhone } : {}),
      ...(settings.savvyAIClientName && !context.clientName ? { client_name: settings.savvyAIClientName } : {}),
      ...(settings.savvyAIClientPhone && !context.clientPhone ? { client_phone: settings.savvyAIClientPhone } : {}),
      // Добавляем ссылку на чат в Avito
      ...(context.url ? {
        link: {
          type: 'chat',
          hint: 'Чат в Avito',
          url: context.url
        }
      } : {})
    };
    
    // Отправляем запрос в Savvy AI
    const response = await fetch(savvyAIEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${settings.savvyAIToken}`
      },
      body: JSON.stringify(payload)
    });
    
    if (response.ok) {
      const data = await response.json();
      console.log('[AvitoAPI] Message sent to Savvy AI successfully');
      
      // Сохраняем chat_id для последующих сообщений
      if (!settings.savvyAIChatId && chatId) {
        await chrome.storage.local.set({ savvyAIChatId: chatId });
      }
      
      // Savvy AI отправляет ответ через вебхук, но мы можем попробовать получить его из ответа
      // или использовать polling (если реализовано)
      // Пока возвращаем null, ответ придет через вебхук
      return null;
    } else {
      let errorData;
      try {
        errorData = await response.json();
      } catch {
        try {
          const errorText = await response.text();
          errorData = { detail: errorText || 'Unknown error' };
        } catch {
          errorData = { detail: 'Unknown error' };
        }
      }
      console.error('[AvitoAPI] Failed to send message to Savvy AI:', response.status, errorData);
      throw new Error(errorData.detail || `HTTP ${response.status}`);
    }
  } catch (error) {
    console.error('[AvitoAPI] Error sending message to Savvy AI:', error);
    throw error;
  }
}

/**
 * Ожидание ответа от Savvy AI через вебхук
 * В браузерном расширении это сложно реализовать напрямую,
 * поэтому используем альтернативный подход - сохраняем ожидающие ответы
 * и проверяем их при получении вебхука (если настроен внешний сервер)
 */
async function waitForSavvyAIResponse(messageId, timeout = 30000) {
  // В браузерном расширении сложно получать вебхуки напрямую
  // Это требует внешнего сервера или использования polling
  // Пока возвращаем null - ответ должен приходить через вебхук на внешний сервер
  return null;
}

/**
 * Проксирование данных в Savvy AI (legacy функция для обратной совместимости)
 * @deprecated Используйте sendMessageToSavvyAI вместо этого
 */
async function proxyToSavvyAI(originalUrl, data, requestDetails) {
  // Если data содержит текст сообщения, используем новую функцию
  if (data && (data.message || data.text)) {
    return await sendMessageToSavvyAI(data.message || data.text, {
      url: originalUrl,
      timestamp: Date.now()
    });
  }
  
  // Иначе просто логируем
  console.log('[AvitoAPI] Legacy proxyToSavvyAI called, data:', data);
  return null;
}

/**
 * Создание API ключа для внешнего доступа
 * Генерирует токен доступа к данным сессии
 */
async function generateAPIKey() {
  const apiKey = `avito_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
  
  // Сохраняем ключ в storage
  await chrome.storage.local.set({
    apiKey: apiKey,
    apiKeyCreated: Date.now()
  });
  
  console.log('[AvitoAPI] API key generated:', apiKey);
  return apiKey;
}

// ===========================
// Message Handling (Communication with Content Scripts)
// ===========================

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  (async () => {
    try {
      switch (request.action) {
        case 'checkAuth':
          const isAuth = await checkAuthentication();
          sendResponse({ authenticated: isAuth, session: avitoSession });
          break;
          
        case 'login':
          const loginResult = await loginAvito(request.username, request.password);
          sendResponse(loginResult);
          break;
          
        case 'getCookies':
          await getAvitoCookies();
          sendResponse({ cookies: avitoSession.cookies, csrfToken: avitoSession.csrfToken });
          break;
          
        case 'getSession':
          await getAvitoCookies();
          sendResponse({ session: avitoSession });
          break;
          
        case 'generateAPIKey':
          const apiKey = await generateAPIKey();
          sendResponse({ apiKey: apiKey });
          break;
          
        case 'proxyRequest':
          // Проксирование произвольного запроса в Savvy AI
          const messageText = request.data?.message || request.data?.text || request.message;
          if (messageText) {
            try {
              const messageId = generateMessageId();
              await sendMessageToSavvyAI(messageText, {
                url: request.url,
                timestamp: Date.now(),
                messageId: messageId,
                chatId: generateChatId(request.url || '')
              });
              sendResponse({ success: true, messageId: messageId, note: 'Message sent to Savvy AI, response will come via webhook' });
            } catch (error) {
              sendResponse({ success: false, error: error.message });
            }
          } else {
            sendResponse({ success: false, error: 'No message text provided' });
          }
          break;
          
        case 'sendToSavvyAI':
          // Прямая отправка сообщения в Savvy AI
          try {
            await sendMessageToSavvyAI(request.message, request.context || {});
            // Сохраняем информацию о том, что мы отправили сообщение и ждем ответ
            const messageId = request.context?.messageId || generateMessageId();
            await chrome.storage.local.set({
              [`pending_savvy_${messageId}`]: {
                messageId: messageId,
                chatId: request.context?.chatId || generateChatId(request.context?.url || ''),
                timestamp: Date.now(),
                originalMessage: request.message
              }
            });
            sendResponse({ success: true, messageId: messageId, note: 'Message sent, waiting for webhook response' });
          } catch (error) {
            sendResponse({ success: false, error: error.message });
          }
          break;
          
        case 'getSavvyAIResponse':
          // Получение ответа от Savvy AI через вебхук сервер API
          try {
            const settings = await chrome.storage.local.get(['savvyAIWebhookUrl']);
            const webhookUrl = settings.savvyAIWebhookUrl;
            
            if (!webhookUrl) {
              sendResponse({ success: false, error: 'Webhook URL not configured' });
              return;
            }
            
            // Извлекаем базовый URL (убираем /webhook/savvy если есть)
            const baseUrl = webhookUrl.replace(/\/webhook\/savvy.*$/, '');
            const apiUrl = `${baseUrl}/api/responses/${request.messageId}`;
            
            console.log('[AvitoAPI] Fetching response from webhook server:', apiUrl);
            
            const apiResponse = await fetch(apiUrl, {
              method: 'GET',
              headers: {
                'Content-Type': 'application/json'
              }
            });
            
            if (apiResponse.ok) {
              const data = await apiResponse.json();
              if (data.success && data.response) {
                console.log('[AvitoAPI] Response received from webhook server');
                sendResponse({ 
                  success: true, 
                  reply: data.response.text,
                  fullResponse: data.response
                });
              } else {
                sendResponse({ success: false, error: 'Response not found in server' });
              }
            } else if (apiResponse.status === 404) {
              sendResponse({ success: false, error: 'Response not found (not received yet)' });
            } else {
              const errorData = await apiResponse.json().catch(() => ({ error: 'Unknown error' }));
              sendResponse({ success: false, error: errorData.error || `HTTP ${apiResponse.status}` });
            }
          } catch (error) {
            console.error('[AvitoAPI] Error fetching response from webhook server:', error);
            sendResponse({ success: false, error: error.message });
          }
          break;
          
        case 'saveSavvyAIResponse':
          // Сохранение ответа от Savvy AI (вызывается внешним сервером или через другой механизм)
          if (!request.messageId || !request.text) {
            sendResponse({ success: false, error: 'messageId and text required' });
            return;
          }
          
          const responses = await chrome.storage.local.get('savvyAIResponses');
          const responsesMap = responses.savvyAIResponses || {};
          responsesMap[request.messageId] = {
            text: request.text,
            timestamp: Date.now(),
            chatId: request.chatId
          };
          await chrome.storage.local.set({ savvyAIResponses: responsesMap });
          sendResponse({ success: true });
          break;
          
        default:
          sendResponse({ error: 'Unknown action' });
      }
    } catch (error) {
      console.error('[AvitoAPI] Message handler error:', error);
      sendResponse({ error: error.message });
    }
  })();
  
  return true; // Асинхронный ответ
});

// ===========================
// Initialization
// ===========================

// Проверяем авторизацию при запуске
chrome.runtime.onStartup.addListener(async () => {
  console.log('[AvitoAPI] Extension started, checking authentication...');
  await checkAuthentication();
});

chrome.runtime.onInstalled.addListener(async () => {
  console.log('[AvitoAPI] Extension installed, checking authentication...');
  await checkAuthentication();
});

// Периодически обновляем cookies (каждые 5 минут)
setInterval(async () => {
  if (avitoSession.isAuthenticated) {
    await getAvitoCookies();
  }
}, 5 * 60 * 1000);

// Инициализация при загрузке
(async () => {
  await checkAuthentication();
  console.log('[AvitoAPI] Background service worker initialized');
})();
