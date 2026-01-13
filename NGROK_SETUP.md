# Настройка ngrok

## Проблема

Ngrok требует регистрации и настройки authtoken для работы.

## Решение

### Шаг 1: Регистрация на ngrok

1. Откройте браузер
2. Перейдите на: https://dashboard.ngrok.com/signup
3. Зарегистрируйтесь (можно через GitHub/Google - быстрее)
4. Это **бесплатно**!

### Шаг 2: Получение authtoken

1. После регистрации перейдите на: https://dashboard.ngrok.com/get-started/your-authtoken
2. Скопируйте ваш **authtoken** (длинная строка типа: `2abc123def456...`)

### Шаг 3: Настройка authtoken

В командной строке выполните:

```bash
ngrok config add-authtoken ВАШ_AUTHTOKEN
```

Замените `ВАШ_AUTHTOKEN` на скопированный токен.

**Пример:**
```bash
ngrok config add-authtoken 2abc123def456ghi789jkl012mno345pqr678stu901vwx234yz
```

### Шаг 4: Запуск ngrok

После настройки authtoken выполните:

```bash
ngrok http 3000
```

Вы увидите что-то вроде:
```
Forwarding   https://abc123.ngrok.io -> http://localhost:3000
```

Скопируйте HTTPS URL: `https://abc123.ngrok.io`

---

## Альтернатива: Использование без регистрации

Если не хотите регистрироваться, можно использовать другие сервисы:

### Вариант 1: webhook.site (для тестирования)

1. Откройте: https://webhook.site
2. Скопируйте уникальный URL
3. Используйте его в Savvy AI

⚠️ **Ограничение:** Только для тестирования, не для продакшена.

### Вариант 2: Деплой на Railway (рекомендуется)

1. Зарегистрируйтесь на: https://railway.app
2. Создайте проект
3. Подключите GitHub репозиторий
4. Railway автоматически задеплоит сервер
5. Получите постоянный URL

✅ **Преимущества:** Работает 24/7, не зависит от вашего компьютера.

---

## Быстрая инструкция для ngrok

1. Регистрация: https://dashboard.ngrok.com/signup
2. Получить токен: https://dashboard.ngrok.com/get-started/your-authtoken
3. Настроить: `ngrok config add-authtoken ВАШ_ТОКЕН`
4. Запустить: `ngrok http 3000`
5. Скопировать HTTPS URL

---

## После настройки ngrok

1. Скопируйте HTTPS URL (например: `https://abc123.ngrok.io`)
2. Укажите в Savvy AI: `https://abc123.ngrok.io/webhook/savvy`
3. Укажите в расширении: `https://abc123.ngrok.io/webhook/savvy`

Готово! 🎉
