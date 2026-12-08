# Налаштування видалення фону AMAZONSAN

Cloudflare Pages не підтримує Images binding напряму. Тому видалення фону виконує окремий Worker.

## 1. Створити Worker
1. Cloudflare Dashboard → Workers & Pages → Create → Worker → Deploy.
2. Назва Worker має бути точно: `amazonsan-background-remover`.
3. Відкрий Worker → Edit code.
4. Заміни код повністю вмістом файлу `workers/background-remover.js` з цього репозиторію та натисни Deploy.

## 2. Додати прив'язки до Worker
У Worker → Settings → Bindings:
- Add → Images; Variable name: `IMAGES`.
- Add → Secret; Variable name: `BACKGROUND_REMOVER_SECRET`; значення — довгий випадковий секрет (не публікувати й не надсилати нікому).

Після збереження натисни Deploy ще раз.

## 3. Підключити Worker до Pages
У проєкті AMAZONSAN → Settings → Functions → Bindings:
- Add → Service; Variable name: `BACKGROUND_REMOVER`; Service: `amazonsan-background-remover`; Environment: Production.
- У Settings → Variables and Secrets додай Secret `BACKGROUND_REMOVER_SECRET` з ТОЧНО ТИМ САМИМ значенням, що й у Worker.

Якщо тестуєш Preview-розгортання, додай Service binding і Secret також для Preview.

## 4. Перерозгорнути Pages
Після збереження налаштувань запусти нове Production deployment гілки `feature/ai-studio`.

## Важливо
- Старий Images binding у Pages більше не потрібен.
- Не вставляй секрет у код, GitHub або повідомлення.
- Worker не дозволяє анонімні запити: він перевіряє спільний секрет, а Pages endpoint перед викликом перевіряє сесію та права адміністратора Supabase.
- Обробка фото виконується через Cloudflare Images. Дотримуйся чинного ліміту свого тарифу Cloudflare.
