# Поштові сповіщення AMAZONSAN

Після надсилання форми «Зв'язатися з продавцем» серверна Cloudflare Pages Function `functions/api/submit-inquiry.js` перевіряє поля, зберігає звернення в `public.product_inquiries` через серверний ключ Supabase і надсилає власнику каталогу лист через Resend. Браузер не отримує service role key або ключ Resend.

## 1. Налаштувати Resend

1. Створити акаунт у Resend: https://resend.com/
2. Для тесту можна використати `onboarding@resend.dev` як адресу відправника. У режимі тестового домену Resend дозволяє надсилати листи лише на адресу власника/підтверджену адресу акаунта.
3. Для повноцінного надсилання на будь-яку адресу потрібно додати й підтвердити власний домен відправника в Resend.
4. Створити API key.

## 2. Додати змінні в Cloudflare Pages

У Cloudflare: Workers & Pages → amazonsan → Settings → Variables and Secrets. Додати для Production (і Preview, якщо потрібно):

| Назва | Значення |
|---|---|
| `RESEND_API_KEY` | API key з Resend (**Secret**) |
| `RESEND_FROM_EMAIL` | Наприклад, `AMAZONSAN <onboarding@resend.dev>` для тесту або адреса на підтвердженому домені |
| `ADMIN_NOTIFICATION_EMAIL` | Поштова адреса власника каталогу |
| `SUPABASE_URL` | URL проєкту Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Service role key з Supabase (**Secret**) |

**Увага:** `SUPABASE_SERVICE_ROLE_KEY` та `RESEND_API_KEY` — тільки серверні Secrets Cloudflare. Не додавати їх до `VITE_*`, коду браузера або GitHub.

## 3. Оновити базу даних

Виконати повний файл `supabase/product_reviews_price_alerts.sql` у Supabase SQL Editor. Він додає поле, яке дозволяє не надсилати повторні листи для одного звернення.

## 4. Перевірка

Після збереження змінних зробити нове розгортання Cloudflare Pages. Надіслати тестове звернення з картки товару. Лист має містити назву товару, ціну, ім'я покупця, контакт і текст повідомлення.

Якщо лист не вдалося надіслати, саме звернення все одно залишається в адмінпанелі; форма показує окреме попередження про недоступність поштового сповіщення. У формі також є приховане honeypot-поле для відсікання простих автоматичних ботів.
