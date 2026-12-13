# План запуску AMAZONSAN як єдиного production-сайту

Цей документ фіксує цільову схему запуску. Він не змінює налаштування Cloudflare і не запускає production deployment.

## Єдина публічна адреса

- Основна адреса для покупців: https://amazonsan.pages.dev/
- Єдине джерело production-коду: GitHub `SanychK/amazonsan`, гілка `main`.
- Єдиний frontend: React + Vite, точка входу `index.html` → `src/main.jsx`.
- Production hosting: Cloudflare Pages.
- `workers.dev` не використовувати як другу адресу каталогу.

Сторінки товарів на кшталт `/product/{id}` залишаються окремими URL для SEO, але всі вони належать одному сайту й одному домену.

## Рекомендована конфігурація Cloudflare Pages

- Project: `amazonsan`.
- Connected repository: `SanychK/amazonsan`.
- Production branch: `main`.
- Root directory: порожньо (корінь репозиторію).
- Build command: `npm run build`.
- Build output directory: `dist`.
- Node.js: 22 (узгоджено з GitHub Actions).
- Не використовувати `npx wrangler deploy` для цього Pages-проєкту.
- Preview deployments — лише для внутрішнього тестування; покупцям повідомляти тільки основну адресу.

## Що має залишитися окремими технічними сервісами

- Worker `amazonsan-background-remover` потрібен як внутрішній сервіс видалення фону. Pages Function `/api/ai-studio` викликає його через Service Binding `BACKGROUND_REMOVER`.
- Workers AI binding `AI` використовується AI Studio.
- Ці сервіси не є окремими сайтами каталогу й не повинні замінювати Pages як публічну адресу.

Старий/дубльований Worker із сайтом `amazonsan.sanychs86.workers.dev` не видаляти, доки в Cloudflare не перевірено, що він не використовується як binding, маршрут або резерв. Після перевірки його публічний storefront слід вимкнути або перенаправити на основний Pages URL. Не вимикати Worker `amazonsan-background-remover`.

## Production-змінні та bindings

### Build-time змінні Vite (Pages)

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

Ці змінні вбудовуються у frontend під час збірки. Вони мають відповідати одному й тому самому Supabase-проєкту, де зберігаються опубліковані товари.

### Server-side змінні Pages Functions

- `SITE_URL=https://amazonsan.pages.dev`
- `SUPABASE_URL` (або наявна сумісна конфігурація `VITE_SUPABASE_URL`)
- `SUPABASE_ANON_KEY` (або сумісна конфігурація `VITE_SUPABASE_ANON_KEY`)
- `RESEND_API_KEY`
- `RESEND_FROM_EMAIL`
- `ADMIN_NOTIFICATION_EMAIL`
- `TAVILY_API_KEY`
- Secret `BACKGROUND_REMOVER_SECRET`

### Bindings Pages

- Workers AI binding: `AI`.
- Service binding: `BACKGROUND_REMOVER` → Worker `amazonsan-background-remover` (Production).

Ніколи не зберігати service-role key, Resend key або інші секрети у `VITE_*`, GitHub-файлах чи frontend-коді. Не змінювати й не копіювати значення секретів під час консолідації.

## SEO та маршрути

Pages Functions уже обробляють:
- головну сторінку та SEO metadata;
- `/product/{id}`;
- `/robots.txt`;
- `/sitemap.xml`;
- `/api/submit-inquiry`;
- `/api/ai-studio`.

Для production `SITE_URL`, canonical, Open Graph URL, robots sitemap URL і посилання у листах мають вказувати на один основний домен. Зараз основний домен — `https://amazonsan.pages.dev`.

Не створювати другу копію frontend у Worker і не переносити Pages Functions у Worker без окремої необхідності.

## Перед запуском — обов'язкова перевірка

1. GitHub: актуальний код у `main`; CI успішно виконує `npm test` і `npm run build`.
2. Cloudflare Pages: Production branch = `main`, build settings відповідають розділу вище.
3. Supabase: головна адреса показує саме production-каталог; запит опублікованих товарів повертає очікувані записи.
4. Картки товарів: фото, ціни, наявність, категорії та переходи на сторінки товарів працюють.
5. Пряме відкриття й оновлення URL `/product/{id}` не дає 404.
6. Авторизація, адмінпанель, додавання/редагування товару та Storage перевірені.
7. Форма звернення зберігає запис у Supabase; окремо підтверджено фактичне надходження email власнику.
8. AI Studio: діагностика Workers AI/Tavily та видалення фону працюють через Pages bindings.
9. `/robots.txt` і `/sitemap.xml` повертають 200; canonical і всі sitemap URL використовують один домен.
10. Сайт перевірено на смартфоні й комп'ютері.
11. Старий storefront на `workers.dev` більше не рекламується як альтернативний сайт; технічний background-remover Worker лишається доступним для Pages binding.

## Безпечна послідовність

1. Спочатку перевірити конфігурацію Cloudflare Pages і production variables без змін.
2. Підготувати код у окремій гілці та перевірити CI/preview.
3. Переглянути diff і лише після цього відкрити PR у `main`.
4. Зливати зміни в `main` тільки після успішних тестів і перевірки preview.
5. Після merge дочекатися успішного Pages production deployment.
6. Перевірити основну адресу та ключові сценарії ще раз.
7. Лише після підтвердження стабільності вимкнути/перенаправити дубльований storefront Worker.

## Відкат

Якщо production перевірка не пройшла, не продовжувати запуск: повернути попередній успішний Pages deployment або зробити revert проблемного commit. Не видаляти Supabase таблиці, Workers, bindings чи GitHub branches як спосіб «очищення» без окремого аналізу залежностей.


## GitHub і відкриті зміни

- Поточна `main` — production source of truth. На момент аудиту branch protection для `main` не ввімкнений; після запуску бажано вимагати Pull Request і успішні CI checks перед злиттям.
- GitHub Actions workflow `.github/workflows/ai-studio-build.yml` запускає `npm test` і `npm run build`. Він не є окремим deploy-механізмом Cloudflare Pages.
- PR #14 містить корисні фільтри й покращення, але також додає `wrangler.jsonc`, `worker/index.js` та переводить інструкції з Pages на Workers Static Assets. Його не можна зливати цілком для цільової схеми Pages.
- PR #16 — окремий напрям монетизації/аналітики з новою SQL-схемою; не включати до передзапускового об'єднання.
- Потрібні зміни з PR #14 слід переносити вибірково в окрему гілку від актуальної `main`, не замінюючи весь застосунок і не змінюючи hosting architecture.
