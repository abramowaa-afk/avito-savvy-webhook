// content.js
// Chrome Extension для работы с Avito: автоматические ответы через AI
// Интегрирован с background.js для управления сессией и проксирования в Savvy AI

// ===========================
// Configuration (selectors)
// ===========================
//
// IMPORTANT:
// You will likely need to adjust these selectors to match Avito's current HTML structure.
// Use DevTools (F12) on the Avito chat page, inspect elements, and update the selectors below.
//
const SELECTORS = {
    // The element that contains the list of messages in the current chat
    messagesContainer: '[data-marker="messages-list"], .desktop-chat__messages, .chat-messages',
  
    // A single message bubble element (both incoming and outgoing)
    message: '[data-marker="message-wrapper"], .chat-message, .desktop-chat-message',
  
    // A class or attribute that indicates the message is incoming (NOT sent by you)
    // Example: ".message_incoming" or "[data-is-outgoing='false']"
    incomingMessage: '.message_incoming, .chat-message_from-partner',
  
    // The DOM element used to type a new message (usually a textarea or contentEditable div)
    messageInput: 'textarea[data-marker="chat-input"], textarea[name="message"], .desktop-chat__textarea textarea',
  
    // The send button for the current chat
    sendButton: 'button[data-marker="send-button"], button[aria-label="Отправить"], .desktop-chat__send-button'
  };
  
  // ===========================
  // State
  // ===========================
  
  // Keep track of the last message we've already replied to.
  // This is a simple in-memory protection against duplicate replies during the current page session.
  let lastRepliedMessageId = null;
  
  // ===========================
  // Utility functions
  // ===========================
  
  /**
   * Wait for a specified amount of time.
   * @param {number} ms - milliseconds to wait
   * @returns {Promise<void>}
   */
  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
  
  /**
   * Generate a random integer between min and max (inclusive).
   * @param {number} min
   * @param {number} max
   * @returns {number}
   */
  function randomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }
  
  /**
   * Генерация ID чата на основе URL
   */
  function generateChatId(url) {
    const urlMatch = url.match(/\/chat\/(\d+)/) || url.match(/chat_id=(\d+)/) || url.match(/\/messages\/(\d+)/);
    if (urlMatch) {
      return `avito_chat_${urlMatch[1]}`;
    }
    return `avito_chat_${btoa(url).replace(/[^a-zA-Z0-9]/g, '').substring(0, 20)}`;
  }
  
  /**
   * Safely query a single element.
   * @param {string} selector
   * @param {Element|Document} [root=document]
   * @returns {Element|null}
   */
  function $(selector, root = document) {
    if (!selector) return null;
    return root.querySelector(selector);
  }
  
  /**
   * Safely query all elements matching a selector.
   * @param {string} selector
   * @param {Element|Document} [root=document]
   * @returns {Element[]}
   */
  function $all(selector, root = document) {
    if (!selector) return [];
    return Array.from(root.querySelectorAll(selector));
  }
  
  // ===========================
  // AI Reply Logic (Placeholder)
  // ===========================
  
  /**
   * AI reply function with integration to background service worker.
   * Использует Savvy AI через background.js для генерации ответов.
   *
   * @param {string} incomingMessageText - The text of the latest incoming message.
   * @returns {Promise<string>} - The generated reply text.
   */
  async function generateReply(incomingMessageText) {
    console.log('[AvitoAI] generateReply called with:', incomingMessageText);

    try {
      // Получаем сессию из background
      const sessionResponse = await chrome.runtime.sendMessage({ action: 'getSession' });
      
      if (!sessionResponse || !sessionResponse.session || !sessionResponse.session.isAuthenticated) {
        console.warn('[AvitoAI] Not authenticated, using fallback reply');
        return `Спасибо за ваше сообщение: "${incomingMessageText}". Я скоро отвечу подробнее.`;
      }

      // Генерируем уникальный ID для сообщения
      const messageId = `avito_msg_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
      const chatId = generateChatId(window.location.href);
      
      // Отправляем сообщение в Savvy AI через background
      const savvyResponse = await chrome.runtime.sendMessage({
        action: 'sendToSavvyAI',
        message: incomingMessageText,
        context: {
          url: window.location.href,
          timestamp: Date.now(),
          source: 'avito_chat',
          messageId: messageId,
          chatId: chatId
        }
      });

      if (savvyResponse && savvyResponse.success) {
        console.log('[AvitoAI] Message sent to Savvy AI, messageId:', messageId);
        
        // Пытаемся получить ответ от Savvy AI
        // Примечание: Savvy AI отправляет ответы через вебхук
        // В браузерном расширении для получения ответов нужен внешний сервер-прокси
        // Или можно использовать polling (проверка каждые несколько секунд)
        
        // Пробуем получить ответ (если он был сохранен через вебхук прокси)
        let reply = null;
        for (let attempt = 0; attempt < 10; attempt++) {
          await sleep(1000); // Ждем 1 секунду между попытками
          
          const responseCheck = await chrome.runtime.sendMessage({
            action: 'getSavvyAIResponse',
            messageId: messageId
          });
          
          if (responseCheck && responseCheck.success && responseCheck.reply) {
            reply = responseCheck.reply;
            console.log('[AvitoAI] Reply received from Savvy AI');
            break;
          }
        }
        
        if (reply) {
          return reply;
        } else {
          console.warn('[AvitoAI] No reply from Savvy AI received. Note: Responses come via webhook, which requires an external server proxy.');
        }
      } else if (savvyResponse && !savvyResponse.success) {
        console.warn('[AvitoAI] Failed to send message to Savvy AI:', savvyResponse.error);
      }

      // Fallback: используем простой ответ если Savvy AI недоступен или ответ не получен
      return `Спасибо за ваше сообщение: "${incomingMessageText}". Я скоро отвечу подробнее.`;
    } catch (error) {
      console.error('[AvitoAI] Error in generateReply:', error);
      // Fallback на простой ответ при ошибке
      return `Спасибо за ваше сообщение: "${incomingMessageText}". Я скоро отвечу подробнее.`;
    }
  }
  
  // ===========================
  // DOM interaction helpers
  // ===========================
  
  /**
   * Try to find the main messages container on the page.
   * @returns {Element|null}
   */
  function getMessagesContainer() {
    const container = $(SELECTORS.messagesContainer);
    if (!container) {
      console.debug('[AvitoAI] Messages container not found. Check SELECTORS.messagesContainer.');
    }
    return container;
  }
  
  /**
   * Extract a "message ID" from a message element.
   * This can be:
   * - data attribute (preferred)
   * - or a combination of text content and position, as a fallback.
   *
   * @param {Element} messageEl
   * @returns {string}
   */
  function getMessageId(messageEl) {
    if (!messageEl) return '';
  
    // Preferred: an explicit data attribute from Avito, if available.
    const explicitId =
      messageEl.getAttribute('data-id') ||
      messageEl.getAttribute('data-message-id') ||
      messageEl.dataset.id ||
      messageEl.dataset.messageId;
  
    if (explicitId) return explicitId;
  
    // Fallback: use text plus index to reduce risk of duplicate key on the same page session.
    const text = (messageEl.textContent || '').trim().slice(0, 50); // limit length
    const index = Array.from(messageEl.parentElement?.children || []).indexOf(messageEl);
    return `${text}::index-${index}`;
  }
  
  /**
   * Check if a message element is an incoming message (not sent by you).
   * This relies on a CSS class / attribute specific to incoming messages.
   *
   * @param {Element} messageEl
   * @returns {boolean}
   */
  function isIncomingMessage(messageEl) {
    if (!messageEl) return false;
  
    // If the message element matches the "incoming" selector, we treat it as incoming.
    if (SELECTORS.incomingMessage && messageEl.matches(SELECTORS.incomingMessage)) {
      return true;
    }
  
    // TODO: If Avito uses a different structure (e.g., nested elements indicating "incoming"),
    // adjust this logic. For example:
    //
    // return !!messageEl.querySelector('.some-incoming-flag-class');
    //
    return false;
  }
  
  /**
   * Extract the textual content of a message element.
   * @param {Element} messageEl
   * @returns {string}
   */
  function getMessageText(messageEl) {
    if (!messageEl) return '';
    return (messageEl.textContent || '').trim();
  }
  
  /**
   * Type text into the message input field in a way that triggers any frameworks (React/Vue).
   * @param {string} text
   */
  function fillMessageInput(text) {
    const input = $(SELECTORS.messageInput);
    if (!input) {
      console.warn('[AvitoAI] Message input not found. Check SELECTORS.messageInput.');
      return;
    }
  
    // For textarea or input
    if ('value' in input) {
      input.value = text;
  
      // Dispatch events so frameworks know the value changed.
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    } else if (input.isContentEditable) {
      // For contentEditable elements, update innerText.
      input.innerText = text;
  
      // Dispatch an input event.
      input.dispatchEvent(new Event('input', { bubbles: true }));
    } else {
      console.warn('[AvitoAI] Message input exists but is neither a standard input/textarea nor contentEditable.');
    }
  }
  
  /**
   * Click the send button to send the current message.
   */
  function clickSendButton() {
    const btn = $(SELECTORS.sendButton);
    if (!btn) {
      console.warn('[AvitoAI] Send button not found. Check SELECTORS.sendButton.');
      return;
    }
    btn.click();
  }
  
  // ===========================
  // Core logic
  // ===========================
  
  /**
   * Find the latest incoming message that hasn't been replied to yet.
   * @returns {Element|null}
   */
  function findLatestUnrepliedIncomingMessage() {
    const container = getMessagesContainer();
    if (!container) return null;
  
    const messages = $all(SELECTORS.message, container);
    if (!messages.length) return null;
  
    // Filter only incoming messages
    const incomingMessages = messages.filter(isIncomingMessage);
    if (!incomingMessages.length) return null;
  
    // Latest message is usually the last in DOM order.
    const latest = incomingMessages[incomingMessages.length - 1];
    const latestId = getMessageId(latest);
  
    // Skip if we've already replied to this message.
    if (!latestId || latestId === lastRepliedMessageId) {
      return null;
    }
  
    return latest;
  }
  
  /**
   * Handle a new incoming message:
   * - Extract text
   * - Call AI
   * - Type reply, wait 2–5 seconds, and send
   *
   * @param {Element} messageEl
   */
  async function handleIncomingMessage(messageEl) {
    if (!messageEl) return;
  
    const messageId = getMessageId(messageEl);
    const messageText = getMessageText(messageEl);
  
    if (!messageText) {
      console.warn('[AvitoAI] Incoming message has no text, skipping.');
      return;
    }
  
    console.log('[AvitoAI] New incoming message detected:', { id: messageId, text: messageText });
  
    // Mark as handled EARLY to reduce duplicate replies on rapid DOM changes.
    lastRepliedMessageId = messageId;
  
    // Get AI-generated reply
    let replyText = '';
    try {
      replyText = await generateReply(messageText);
    } catch (err) {
      console.error('[AvitoAI] Error in generateReply:', err);
      return;
    }
  
    if (!replyText) {
      console.warn('[AvitoAI] AI returned empty reply, nothing will be sent.');
      return;
    }
  
    // Type the reply into the input
    fillMessageInput(replyText);
  
    // Human-like delay (2–5 seconds)
    const delayMs = randomInt(2000, 5000);
    console.log(`[AvitoAI] Waiting ${delayMs}ms before sending reply...`);
    await sleep(delayMs);
  
    // Send the message
    clickSendButton();
  
    console.log('[AvitoAI] Reply sent.');
  }
  
  /**
   * Check for a new message and react if needed.
   * This function is called by the MutationObserver and can also be called manually.
   */
  function processPotentialNewMessages() {
    const latestIncoming = findLatestUnrepliedIncomingMessage();
    if (!latestIncoming) {
      // Nothing new or already handled
      return;
    }
  
    // Fire-and-forget; no need to await here
    handleIncomingMessage(latestIncoming).catch((err) => {
      console.error('[AvitoAI] Error while handling incoming message:', err);
    });
  }
  
  // ===========================
  // MutationObserver setup
  // ===========================
  
  /**
   * Initialize a MutationObserver on the messages container to detect new messages.
   */
  function setupMessageObserver() {
    const container = getMessagesContainer();
    if (!container) {
      console.warn('[AvitoAI] Cannot set up observer: messages container not found yet.');
      return;
    }
  
    const observer = new MutationObserver((mutations) => {
      // We don't rely on mutation details here; we simply check for a new message.
      processPotentialNewMessages();
    });
  
    observer.observe(container, {
      childList: true, // when new message nodes are added
      subtree: true    // observe nested nodes as well
    });
  
    console.log('[AvitoAI] MutationObserver set up on messages container.');
  }
  
  /**
   * Try to initialize the script once the page is ready.
   * Includes some retry logic in case the chat DOM loads slowly.
   */
  function initAvitoAssistant() {
    console.log('[AvitoAI] Initializing Avito Chat AI Reply Assistant...');
  
    let attempts = 0;
    const maxAttempts = 20;
    const intervalMs = 500;
  
    const intervalId = setInterval(() => {
      attempts += 1;
  
      const container = getMessagesContainer();
      const input = $(SELECTORS.messageInput);
      const sendButton = $(SELECTORS.sendButton);
  
      if (container && input && sendButton) {
        clearInterval(intervalId);
        console.log('[AvitoAI] Required elements found. Starting observer.');
        setupMessageObserver();
  
        // Optional: run an initial check in case there is already a new unread message on load.
        processPotentialNewMessages();
      } else if (attempts >= maxAttempts) {
        clearInterval(intervalId);
        console.warn('[AvitoAI] Could not find required chat elements after several attempts. Check selectors.');
      } else {
        console.debug('[AvitoAI] Waiting for chat DOM to be ready...');
      }
    }, intervalMs);
  }
  
  // ===========================
  // Integration with Background Service Worker
  // ===========================

  /**
   * Проверка авторизации при загрузке страницы
   */
  async function checkAuthOnLoad() {
    try {
      const response = await chrome.runtime.sendMessage({ action: 'checkAuth' });
      if (response && response.authenticated) {
        console.log('[AvitoAI] User is authenticated, assistant ready');
      } else {
        console.warn('[AvitoAI] User is not authenticated. Please login via extension popup.');
      }
    } catch (error) {
      console.error('[AvitoAI] Error checking auth:', error);
    }
  }

  // Проверяем авторизацию при загрузке
  checkAuthOnLoad();

  // Run initialization when the content script loads.
  initAvitoAssistant();