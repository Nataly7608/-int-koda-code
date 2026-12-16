# Текст по-человечески

Веб-приложение, которое переписывает «нейротекст» (текст, сгенерированный AI) в живое описание товара для карточек Wildberries и Ozon. Смысл, факты, имена и цифры сохраняются — меняется только подача.

**Проект:** учебный MVP интенсива ZeroCoder.

---

## Проблема

- WB/Ozon отклоняют карточки с формулировкой «Описание содержит признаки машинной генерации».
- Селлер тратит 30–60 минут на ручную переписку одного описания.
- Платит за 2–3 сервиса «анти-AI» без стабильного результата.
- Карточка с «нейротекстом» конвертирует на 20–40% хуже живой.

## Решение

Селлер вставляет нейротекст → выбирает стиль (естественный / простой / тёплый / деловой) и площадку (WB / Ozon) → получает готовый «человечный» текст → копирует в карточку.

**Цель:** время обработки одного описания — с 30–60 минут до 2–3 минут.

---

## Стек

| Слой | Технология |
|---|---|
| Фронтенд | React + Vite + JavaScript |
| Стили | Tailwind CSS |
| Бэкенд | Vercel Functions (serverless) |
| AI-модель | GigaChat API (Сбер) |
| Хранилище лидов | Supabase (Postgres) |
| Хостинг | Vercel (бесплатный тариф) |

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
│   ├── components/          # Header, StyleSelector, PlatformSelector, TextPanel, LeadForm, ResultPanel, ErrorMessage
│   ├── api/client.js        # fetch-обёртки к /api/rewrite и /api/lead
│   ├── utils/               # validation.js, storage.js, constants.js
│   ├── App.jsx
│   ├── main.jsx
│   └── index.css            # токены дизайна (design.md §14)
├── scripts/
│   ├── dev.js               # запуск API + Vite одной командой
│   └── dev-api.js           # локальный API-сервер на :3001
├── supabase/schema.sql      # DDL таблицы leads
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

## Запуск локально

```bash
npm install
cp .env.example .env   # заполнить ключами (без них API вернёт 503/500)
npm run dev            # API на :3001 + фронт на :5173
```

- `npm run dev` — поднимает и API, и фронт.
- `npm run dev:api` — только API (нужен, если фронт запускается отдельно).
- `npm run dev:web` — только фронт.
- `npm test` — юнит-тесты нормализации, лимитов, rate limit и промптов.
- `bash tests/smoke.sh` — проверка кодов ответа (нужен запущенный API).
- `bash tests/rate-limit.sh` — проверка, что 4-й запрос за час отдаёт 429.

> На Windows `tests/*.sh` запускаются через Git Bash: `bash tests/smoke.sh`.

### Таблица leads в Supabase

Supabase Dashboard → SQL Editor → выполнить `supabase/schema.sql`:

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

RLS включён: запись идёт только serverless-функцией с service role ключом,
публичный anon-ключ не даёт ни читать, ни писать.

### TLS к GigaChat

`ngw.devices.sberbank.ru` и `gigachat.devices.sberbank.ru` используют цепочку
**Russian Trusted Root/Sub CA** (НУЦ Минцифры), которой нет в системном
хранилище Node.js. Поэтому в `api/utils/gigachatCa.js` встроен публичный
сертификат и подкладывается в `https.Agent`. Отключать проверку TLS нельзя.

---

## Документация

- **[ТЗ-текст-по-человечески.md](./ТЗ-текст-по-человечески.md)** — полное техническое задание: цель, аудитория, сценарий, экраны, функции, данные, состояния, ограничения, мобильные требования, критерии приёмки, метрика успеха, роадмап, риски.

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
| `SUPABASE_KEY` | ключ (service role) для записи лидов |
| `APP_ORIGIN` | домен приложения для CORS (опционально) |
| `API_PORT` | порт локального API-сервера, по умолчанию 3001 |

`.env` в `.gitignore` — в репозиторий не попадает. На продакшене переменные задаются в настройках Vercel.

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

## Статус

| Этап | Статус |
|---|---|
| ТЗ | готово |
| Скелет проекта | готово |
| Серверная часть | готово (реальный вызов GigaChat проверен только при наличии ключей) |
| Промпты | заготовки 4 стилей, нужна калибровка на 20 прогонах |
| Фронтенд | не начат |
| Деплой | не начат |

### Что проверено

- `npm test` — 14 юнит-тестов: нормализация markdown, кавычки, кодовые блоки,
  лимиты WB/Ozon/±20%, интервал 20 сек и 3 запроса в час, валидность стилей,
  защита от инъекций через `<text>`.
- `bash tests/smoke.sh` — 15 проверок кодов ответа `/api/rewrite` и `/api/lead`
  (валидация, 405, 404, OPTIONS, поведение без ключей и без Supabase).
- `bash tests/rate-limit.sh` — 4-й запрос в час отдаёт HTTP 429.
- TLS к обоим хостам GigaChat (`ngw.devices.sberbank.ru:9443`,
  `gigachat.devices.sberbank.ru:443`) проверен с сертификатом Минцифры.

### Не проверено (нужны ключи)

- Реальный ответ GigaChat и качество переписывания в 4 стилях.
- Запись лида в Supabase (таблица не создана).
