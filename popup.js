// popup.js
// Логика для popup интерфейса расширения

document.addEventListener('DOMContentLoaded', async () => {
  // Элементы DOM
  const statusIndicator = document.getElementById('statusIndicator');
  const statusMessage = document.getElementById('statusMessage');
  const loginSection = document.getElementById('loginSection');
  const authenticatedSection = document.getElementById('authenticatedSection');
  const usernameInput = document.getElementById('username');
  const passwordInput = document.getElementById('password');
  const loginBtn = document.getElementById('loginBtn');
  const loginError = document.getElementById('loginError');
  const loginSuccess = document.getElementById('loginSuccess');
  const refreshBtn = document.getElementById('refreshBtn');
  const generateApiKeyBtn = document.getElementById('generateApiKeyBtn');
  const apiKeySection = document.getElementById('apiKeySection');
  const apiKeyDisplay = document.getElementById('apiKeyDisplay');
  const csrfTokenDisplay = document.getElementById('csrfToken');
  const userIdDisplay = document.getElementById('userId');
  const savvyTokenInput = document.getElementById('savvyToken');
  const savvyWebhookUrlInput = document.getElementById('savvyWebhookUrl');
  const savvySecretInput = document.getElementById('savvySecret');
  const saveSavvyBtn = document.getElementById('saveSavvyBtn');
  const savvySaveStatus = document.getElementById('savvySaveStatus');
  
  // Проверка статуса при загрузке
  await checkStatus();
  
  // Обработчики событий
  loginBtn.addEventListener('click', handleLogin);
  refreshBtn.addEventListener('click', handleRefresh);
  generateApiKeyBtn.addEventListener('click', handleGenerateAPIKey);
  saveSavvyBtn.addEventListener('click', handleSaveSavvySettings);
  
  // Добавляем кнопку для использования существующей сессии (если пользователь уже залогинен)
  const useSessionBtn = document.createElement('button');
  useSessionBtn.textContent = 'Использовать текущую сессию браузера';
  useSessionBtn.className = 'btn-secondary';
  useSessionBtn.style.marginTop = '10px';
  useSessionBtn.addEventListener('click', handleUseExistingSession);
  loginSection.appendChild(useSessionBtn);
  
  // Загрузка сохраненных настроек
  await loadSavvySettings();
  
  /**
   * Проверка статуса авторизации
   */
  async function checkStatus() {
    try {
      const response = await chrome.runtime.sendMessage({ action: 'checkAuth' });
      
      if (response && response.authenticated) {
        updateUI(true, response.session);
      } else {
        updateUI(false);
      }
    } catch (error) {
      console.error('Error checking status:', error);
      updateUI(false);
    }
  }
  
  /**
   * Обновление UI в зависимости от статуса
   */
  function updateUI(isAuthenticated, session = null) {
    if (isAuthenticated) {
      statusIndicator.className = 'status-indicator connected';
      statusMessage.textContent = 'Подключено к Avito';
      loginSection.classList.add('hidden');
      authenticatedSection.classList.remove('hidden');
      
      if (session) {
        csrfTokenDisplay.textContent = session.csrfToken || 'Не найден';
        userIdDisplay.textContent = session.userId || 'Не найден';
      }
    } else {
      statusIndicator.className = 'status-indicator disconnected';
      statusMessage.textContent = 'Не авторизован';
      loginSection.classList.remove('hidden');
      authenticatedSection.classList.add('hidden');
    }
  }
  
  /**
   * Обработка входа
   */
  async function handleLogin() {
    const username = usernameInput.value.trim();
    const password = passwordInput.value.trim();
    
    if (!username || !password) {
      showError('Пожалуйста, введите логин и пароль');
      return;
    }
    
    loginBtn.disabled = true;
    loginBtn.textContent = 'Вход...';
    hideMessages();
    
    try {
      const response = await chrome.runtime.sendMessage({
        action: 'login',
        username: username,
        password: password
      });
      
      if (response && response.success) {
        showSuccess('Успешный вход!');
        setTimeout(async () => {
          await checkStatus();
        }, 1000);
      } else {
        const errorMsg = response?.error || 'Ошибка входа. Проверьте логин и пароль.';
        
        // Более понятные сообщения об ошибках
        if (errorMsg.includes('CSRF')) {
          showError('Ошибка получения CSRF токена. Попробуйте:\n1. Открыть https://www.avito.ru/profile/login в новой вкладке\n2. Войти вручную\n3. Затем обновить статус здесь');
        } else if (errorMsg.includes('failed') || errorMsg.includes('status')) {
          showError('Ошибка входа. Возможно:\n- Неверный логин или пароль\n- Требуется капча\n- Попробуйте войти через браузер');
        } else {
          showError(errorMsg);
        }
      }
    } catch (error) {
      console.error('Login error:', error);
      showError('Ошибка при входе: ' + error.message);
    } finally {
      loginBtn.disabled = false;
      loginBtn.textContent = 'Войти в Avito';
    }
  }
  
  /**
   * Использовать существующую сессию браузера
   */
  async function handleUseExistingSession() {
    loginBtn.disabled = true;
    loginBtn.textContent = 'Проверка...';
    hideMessages();
    
    try {
      // Просто проверяем авторизацию
      const response = await chrome.runtime.sendMessage({ action: 'checkAuth' });
      
      if (response && response.authenticated) {
        showSuccess('Используется существующая сессия!');
        setTimeout(async () => {
          await checkStatus();
        }, 500);
      } else {
        showError('Сессия не найдена. Пожалуйста:\n1. Откройте https://www.avito.ru\n2. Войдите вручную\n3. Затем обновите статус здесь');
      }
    } catch (error) {
      console.error('Session check error:', error);
      showError('Ошибка проверки сессии: ' + error.message);
    } finally {
      loginBtn.disabled = false;
      loginBtn.textContent = 'Войти в Avito';
    }
  }
  
  /**
   * Обновление сессии
   */
  async function handleRefresh() {
    refreshBtn.disabled = true;
    refreshBtn.textContent = 'Обновление...';
    
    try {
      const response = await chrome.runtime.sendMessage({ action: 'getSession' });
      
      if (response && response.session) {
        csrfTokenDisplay.textContent = response.session.csrfToken || 'Не найден';
        userIdDisplay.textContent = response.session.userId || 'Не найден';
        showSuccess('Сессия обновлена');
      }
    } catch (error) {
      console.error('Refresh error:', error);
      showError('Ошибка обновления сессии');
    } finally {
      refreshBtn.disabled = false;
      refreshBtn.textContent = 'Обновить сессию';
    }
  }
  
  /**
   * Генерация API ключа
   */
  async function handleGenerateAPIKey() {
    generateApiKeyBtn.disabled = true;
    generateApiKeyBtn.textContent = 'Генерация...';
    
    try {
      const response = await chrome.runtime.sendMessage({ action: 'generateAPIKey' });
      
      if (response && response.apiKey) {
        apiKeyDisplay.textContent = response.apiKey;
        apiKeySection.classList.remove('hidden');
        showSuccess('API ключ сгенерирован');
      }
    } catch (error) {
      console.error('API key generation error:', error);
      showError('Ошибка генерации API ключа');
    } finally {
      generateApiKeyBtn.disabled = false;
      generateApiKeyBtn.textContent = 'Сгенерировать API ключ';
    }
  }
  
  /**
   * Сохранение настроек Savvy AI
   */
  async function handleSaveSavvySettings() {
    const token = savvyTokenInput.value.trim();
    const webhookUrl = savvyWebhookUrlInput.value.trim();
    const secret = savvySecretInput.value.trim();
    
    if (!token) {
      savvySaveStatus.textContent = '❌ Введите токен персонального канала';
      savvySaveStatus.style.color = '#f44336';
      return;
    }
    
    if (!webhookUrl) {
      savvySaveStatus.innerHTML = '⚠️ Рекомендуется указать URL вебхука для получения ответов<br>См. инструкцию в файле WEBHOOK_SETUP.md';
      savvySaveStatus.style.color = '#ff9800';
      // Продолжаем сохранение, но предупреждаем
    }
    
    saveSavvyBtn.disabled = true;
    saveSavvyBtn.textContent = 'Сохранение...';
    savvySaveStatus.textContent = '';
    
    try {
      await chrome.storage.local.set({
        savvyAIToken: token,
        savvyAIWebhookUrl: webhookUrl || null,
        savvyAISecret: secret || null
      });
      
      if (webhookUrl) {
        savvySaveStatus.textContent = '✅ Настройки Savvy AI сохранены\n⚠️ Не забудьте указать этот же URL в настройках Savvy AI!';
      } else {
        savvySaveStatus.innerHTML = '✅ Настройки сохранены<br>⚠️ Без вебхука ответы от Savvy AI не будут приходить';
      }
      savvySaveStatus.style.color = '#4caf50';
      
      // Очищаем через 5 секунд
      setTimeout(() => {
        savvySaveStatus.textContent = '';
      }, 5000);
    } catch (error) {
      console.error('Save settings error:', error);
      savvySaveStatus.textContent = '❌ Ошибка сохранения настроек: ' + error.message;
      savvySaveStatus.style.color = '#f44336';
    } finally {
      saveSavvyBtn.disabled = false;
      saveSavvyBtn.textContent = 'Сохранить настройки';
    }
  }
  
  /**
   * Загрузка настроек Savvy AI
   */
  async function loadSavvySettings() {
    try {
      const result = await chrome.storage.local.get([
        'savvyAIToken',
        'savvyAIWebhookUrl',
        'savvyAISecret'
      ]);
      
      if (result.savvyAIToken) {
        savvyTokenInput.value = result.savvyAIToken;
      }
      
      if (result.savvyAIWebhookUrl) {
        savvyWebhookUrlInput.value = result.savvyAIWebhookUrl;
      }
      
      if (result.savvyAISecret) {
        savvySecretInput.value = result.savvyAISecret;
      }
    } catch (error) {
      console.error('Load settings error:', error);
    }
  }
  
  /**
   * Показать сообщение об ошибке
   */
  function showError(message) {
    loginError.textContent = message;
    loginError.classList.remove('hidden');
    loginSuccess.classList.add('hidden');
  }
  
  /**
   * Показать сообщение об успехе
   */
  function showSuccess(message) {
    loginSuccess.textContent = message;
    loginSuccess.classList.remove('hidden');
    loginError.classList.add('hidden');
    
    // Скрыть через 3 секунды
    setTimeout(() => {
      loginSuccess.classList.add('hidden');
    }, 3000);
  }
  
  /**
   * Скрыть все сообщения
   */
  function hideMessages() {
    loginError.classList.add('hidden');
    loginSuccess.classList.add('hidden');
  }
});
