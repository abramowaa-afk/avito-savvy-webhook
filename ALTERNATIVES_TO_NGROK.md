# Альтернативы ngrok (если IP заблокирован)

## Проблема

Ngrok не разрешает подключение с вашего IP-адреса. Это может быть из-за:
- Географических ограничений
- Политики безопасности ngrok
- Ограничений провайдера

## Решения

### ✅ Решение 1: Cloudflare Tunnel (cloudflared) - РЕКОМЕНДУЕТСЯ

**Преимущества:**
- Бесплатно
- Не требует регистрации для базового использования
- Работает из любой страны
- Быстрая настройка

**Установка и запуск:**

1. **Скачайте cloudflared:**
   - Перейдите: https://github.com/cloudflare/cloudflared/releases
   - Скачайте `cloudflared-windows-amd64.exe`
   - Переименуйте в `cloudflared.exe`
   - Положите в папку `E:\avito_API\` или в любую папку в PATH

2. **Запустите туннель:**
   ```bash
   cloudflared tunnel --url http://localhost:3000
   ```

3. **Скопируйте HTTPS URL** (например: `https://abc123.trycloudflare.com`)

**Готово!** Используйте этот URL в Savvy AI.

---

### ✅ Решение 2: LocalTunnel

**Установка:**
```bash
npm install -g localtunnel
```

**Запуск:**
```bash
lt --port 3000
```

**Скопируйте URL** и используйте его.

---

### ✅ Решение 3: Serveo (без установки)

**Просто выполните в командной строке:**
```bash
ssh -R 80:localhost:3000 serveo.net
```

**Или через PowerShell:**
```powershell
ssh -R 80:localhost:3000 serveo.net
```

**Скопируйте URL** который покажет.

---

### ✅ Решение 4: webhook.site (для тестирования)

1. Откройте: https://webhook.site
2. Скопируйте уникальный URL
3. Используйте его в Savvy AI

⚠️ **Ограничение:** Только для тестирования, не для продакшена.

---

### ⭐ Решение 5: Деплой на Railway (ЛУЧШИЙ ВАРИАНТ)

**Преимущества:**
- Работает 24/7
- Не зависит от вашего компьютера
- Постоянный URL
- Бесплатный тарифный план

**Инструкция:**

1. **Зарегистрируйтесь:** https://railway.app (через GitHub)

2. **Создайте проект:**
   - Нажмите "New Project"
   - Выберите "Deploy from GitHub repo"
   - Если репозитория нет, создайте новый на GitHub

3. **Настройте деплой:**
   - Railway автоматически определит Node.js проект
   - Установит зависимости (`npm install`)
   - Запустит сервер (`npm start`)

4. **Получите URL:**
   - В настройках проекта → "Settings" → "Networking"
   - Нажмите "Generate Domain"
   - Скопируйте URL (например: `https://your-app.railway.app`)

5. **Используйте URL:**
   - В Savvy AI: `https://your-app.railway.app/webhook/savvy`
   - В расширении: `https://your-app.railway.app/webhook/savvy`

**Готово!** Сервер работает постоянно, даже если ваш компьютер выключен.

---

### Решение 6: Vercel

1. Установите Vercel CLI:
   ```bash
   npm i -g vercel
   ```

2. В папке проекта:
   ```bash
   vercel
   ```

3. Следуйте инструкциям

---

## Рекомендация

**Для быстрого тестирования:** Используйте **cloudflared** (Решение 1)

**Для постоянной работы:** Используйте **Railway** (Решение 5)

---

## Быстрый старт с cloudflared

1. Скачайте: https://github.com/cloudflare/cloudflared/releases/latest
2. Распакуйте `cloudflared-windows-amd64.exe` в папку проекта
3. Запустите:
   ```bash
   cloudflared tunnel --url http://localhost:3000
   ```
4. Скопируйте HTTPS URL
5. Используйте в Savvy AI и расширении

**Готово за 2 минуты!** 🚀
