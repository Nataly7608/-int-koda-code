# Текст по-человечески

Веб-приложение, которое переписывает «нейротекст» (текст, сгенерированный AI) в живое описание товара для карточек Wildberries и Ozon. Смысл, факты, имена и цифры сохраняются — меняется только подача.

**Проект:** учебный MVP интенсива ZeroCoder.

---

## Статус

✅ Проект сдан. Боевой деплой на Vercel.

## Ссылки

- Приложение: https://int-koda-code.vercel.app
- GitHub: https://github.com/Nataly7608/int-koda-code
- VK-сообщество: https://vk.ru/club244297575
- Доска проекта: https://boards.yandex.ru/whiteboard/?hash=38725b745f2dedc8ce3dfb6bf1413e83

## Стек

React 18 + Vite + Tailwind CSS + GigaChat API + Supabase (Postgres + RLS) + Vercel (serverless)

## Что сделано

- **ТЗ:** 16 критериев приёмки ([Doc/ТЗ-текст-по-человечески.md](./Doc/ТЗ-текст-по-человечески.md))
- **Серверная часть:** serverless-функции `api/rewrite.js` и `api/lead.js`, реальный вызов GigaChat работает
- **Промпты:** 4 стиля (Естественный, Простой, Тёплый, Деловой), защита от инъекций, лимиты площадок
- **Фронтенд:** форма ввода 100–5000 символов, выбор стиля и площадки (WB/Ozon), счётчик символов, кнопка «Скопировать», форма контактов с чекбоксом ПД, черновик в localStorage
- **Деплой:** Vercel, production, https://int-koda-code.vercel.app
- **VK:** ссылка в футере (`Footer.jsx`), `target="_blank"`
- **Supabase:** таблица `leads`, запись лидов, RLS, `stored:true`
- **Исправлен баг:** при F5 черновик восстанавливается из localStorage

## Проблема

- WB/Ozon отклоняют карточки с формулировкой «Описание содержит признаки машинной генерации».
- Селлер тратит 30–60 минут на ручную переписку одного описания.
- Платит за 2–3 сервиса «анти-AI» без стабильного результата.
- Карточка с «нейротекстом» конвертирует на 20–40% хуже живой.

## Решение

Селлер вставляет нейротекст → выбирает стиль (естественный / простой / тёплый / деловой) и площадку (WB / Ozon) → получает готовый «человечный» текст → копирует в карточку.

**Цель:** время обработки одного описания — с 30–60 минут до 2–3 минут.

## Лимиты площадок

- **WB:** ≤1000 символов. Результат длиннее — ответ 422 с понятным сообщением (текст не обрезается автоматически, чтобы не портить описание).
- **Ozon:** ≤5000 символов (официальный максимум 6000, запас 1000 на html-теги).
- Без площадки: результат должен отличаться от исходника в пределах ±20%.

---

## Структура проекта

```
text-po-chelovecheski/
├── api/                     # Vercel Functions (serverless)
│   ├── rewrite.js           # POST: текст + стиль + площадка → GigaChat → результат
│   ├── lead.js              # POST: имя + телефон + согласие → Supabase
│   ├── certs/               # корневой сертификат Минцифры (нужен для GigaChat TLS)
│   └── utils/
│       ├── token.js         # OAuth2 + ротация токена GigaChat (кэш в памяти)
│       ├── gigachat.js      # Chat Completions, ротация по 401, ретрай по 429
│       ├── prompts.js       # системные промпты 4 стилей + защита от инъекций
│       ├── rateLimit.js     # 3/час на IP, 30/сутки глобально, интервал 20 сек
│       ├── text.js          # нормализация markdown + проверка лимитов площадок
│       ├── http.js          # CORS, чтение тела ≤10 КБ, JSON-ответы, IP
│       └── gigachatCa.js    # PEM корневого сертификата (строкой, для Vercel)
├── src/
│   ├── components/          # Header, StyleSelector, PlatformSelector, TextPanel,
│   │                        # LeadForm, ResultPanel, ErrorMessage, Footer
│   ├── api/client.js        # fetch-обёртки к /api/rewrite и /api/lead
│   ├── utils/               # validation.js, storage.js, constants.js
│   ├── App.jsx
│   ├── main.jsx
│   └── index.css            # токены дизайна (design.md §14)
├── scripts/
│   ├── dev.js               # запуск API + Vite одной командой
│   └── dev-api.js           # локальный API-сервер на :3001
├── supabase/schema.sql      # DDL таблицы leads + RLS-политика
├── tests/
│   ├── api.test.js          # юнит-тесты (npm test)
│   ├── smoke.sh             # проверка кодов ответа API
│   └── rate-limit.sh        # проверка 429 на 4-м запросе
├── public/
│   ├── privacy-policy.html  # политика обработки ПД
│   └── fonts/               # Manrope и Golos Text (локально, без CDN)
├── .env.example
├── .gitignore
├── index.html
├── package.json
├── vite.config.js           # proxy /api → localhost:3001
├── tailwind.config.js
├── postcss.config.js
├── vercel.json
└── README.md
```

---

## Как запустить локально

```bash
npm install
npm run dev
```

Откроется на http://localhost:5173

- `npm run dev` — поднимает и API (:3001), и фронт (:5173).
- `npm run dev:api` — только API (нужен, если фронт запускается отдельно).
- `npm run dev:web` — только фронт.
- `npm test` — юнит-тесты нормализации, лимитов, rate limit и промптов.

> Без заполненного `.env` (ключи GigaChat и Supabase) API вернёт 500/503.
> На Windows `tests/*.sh` запускаются через Git Bash: `bash tests/smoke.sh`.

### Таблица leads в Supabase

Supabase Dashboard → SQL Editor → выполнить `supabase/schema.sql` (для уже созданной таблицы — `supabase/fix-leads-grant.sql`):

```sql
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null,
  phone text not null,
  consent boolean not null default true,
  platform text,
  style text
);
alter table public.leads enable row level security;
```

RLS: анонимному ключу разрешена **только вставка** (`GRANT INSERT`, политика
`leads_anon_insert` с проверкой согласия и длины полей); `SELECT`, `UPDATE` и
`DELETE` для роли `anon` закрыты. При недоступности базы результат пользователю
всё равно показывается — `/api/lead` отвечает `{"ok":true,"stored":false}`.

### TLS к GigaChat

`ngw.devices.sberbank.ru` и `gigachat.devices.sberbank.ru` используют цепочку
**Russian Trusted Root/Sub CA** (НУЦ Минцифры), которой нет в системном
хранилище Node.js. Поэтому в `api/utils/gigachatCa.js` встроен публичный
сертификат и подкладывается в `https.Agent`. Отключать проверку TLS нельзя.

---

## Документация

- **[ТЗ-текст-по-человечески.md](./ТЗ-текст-по-человечески.md)** — полное техническое задание: цель, аудитория, сценарий, экраны, функции, данные, состояния, ограничения, мобильные требования, критерии приёмки, метрика успеха, роадмап, риски.
- **Doc/ОТЧЁТ-О-ВЫПОЛНЕНИИ.md** — отчёт о выполнении: шаги, приёмка по критериям, деплой, структура проекта.
- **Doc/карточки_доски.md** — карточки для Яндекс Досок и чек-лист приёмки.

---

## Переменные окружения

Скопировать `.env.example` → `.env` и заполнить:

| Переменная | Описание |
|---|---|
| `GIGACHAT_CLIENT_ID` | client_id приложения GigaChat API |
| `GIGACHAT_CLIENT_SECRET` | client_secret приложения GigaChat API |
| `GIGACHAT_SCOPE` | область OAuth, по умолчанию `GIGACHAT_API_PERS` |
| `GIGACHAT_MODEL` | модель, по умолчанию `GigaChat` |
| `SUPABASE_URL` | URL проекта Supabase |
| `SUPABASE_KEY` | publishable (anon) ключ — только на вставку лидов через RLS |
| `APP_ORIGIN` | домен приложения для CORS (опционально; на Vercel подставляется автоматически) |
| `API_PORT` | порт локального API-сервера, по умолчанию 3001 |

`.env` в `.gitignore` — в репозиторий не попадает. На продакшене переменные заданы в Vercel → Settings → Environment Variables (Production и Preview).

---

## Ключевые ограничения (MVP)

- Текст: 100–5000 символов. Меньше 100 — кнопка неактивна; больше 5000 — кнопка неактивна (без обрезки).
- Результат: WB — ≤1000 символов, Ozon — ≤5000, без площадки — ±20% от исходника.
- Вывод — чистый текст, без markdown.
- Согласие на обработку ПД — обязательный чекбокс (не предустановлен).
- Rate limit: 3 запроса/час на IP, 30 запросов/сутки глобально, интервал ≥20 сек между запросами.
- Таймаут сервера — 15 сек; тело запроса — ≤10 КБ.
- Ключи API — только в переменных окружения на сервере; фронт к GigaChat напрямую не ходит.

---

## Что НЕ сделано / ограничения

- **VK API не подключён** — только текстовая ссылка в футере (статистика переходов доступна только внутри VK).
- **Аналитика токенов не реализована** — вычеркнута как избыточная для учебного проекта.
- **UNIQUE-ограничение на `phone` в `leads`** — запланировано.
- История запросов, аккаунты пользователей и загрузка файлов не реализованы — соответствует ТЗ (MVP без регистрации).

---

## Что проверено

- `npm test` — 14 юнит-тестов: нормализация markdown, кавычки, кодовые блоки,
  лимиты WB/Ozon/±20%, интервал 20 сек и 3 запроса в час, валидность стилей,
  защита от инъекций через `<text>`.
- `bash tests/smoke.sh` — 15 проверок кодов ответа `/api/rewrite` и `/api/lead`
  (валидация, 405, 404, OPTIONS, поведение без ключей и без Supabase).
- `bash tests/rate-limit.sh` — 4-й запрос в час отдаёт HTTP 429.
- TLS к обоим хостам GigaChat (`ngw.devices.sberbank.ru:9443`,
  `gigachat.devices.sberbank.ru:443`) проверен с сертификатом Минцифры.

### Проверено на боевом домене

- Реальный ответ GigaChat и различимость 4 стилей на одном тексте (прогон стилей зафиксирован в `test-styles-result.txt`).
- Запись лида в Supabase: `/api/lead` → `{"ok":true,"stored":true}`, строка видна в Table Editor.
- CORS: для домена приложения возвращается `Access-Control-Allow-Origin`, для чужого origin — нет.
- Восстановление черновика после F5 (баг исправлен и проверен).
- Адаптивная вёрстка на мобильном разрешении 390×844: одна колонка, стили 2×2, горизонтального скролла нет.
- Совместимость: вёрстка проверена в браузере на движке Chromium (Edge); Firefox и Safari не тестировались.
