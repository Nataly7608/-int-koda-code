# -*- coding: utf-8 -*-
"""
commands_history.py — справочник команд, использованных при создании приложения
«Текст по-человечески» (React + Vite + Tailwind + Vercel Functions + Supabase + GigaChat).

Запуск:
    python commands_history.py            # показать все команды по шагам
    python commands_history.py --step 4   # только команды указанного шага
    python commands_history.py --list     # только названия шагов

Файл НИЧЕГО не выполняет: это документация. Все команды — для Git Bash (Windows)
с портативным Node.js в PATH.
"""

import argparse
import sys

# Консоль Windows может быть в cp1251 — принудительно UTF-8, иначе UnicodeEncodeError
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

NODE_PATH = (
    'export PATH="/c/Users/natv7/AppData/Local/Programs/nodejs/'
    'node-v26.15.0-win-x64:$PATH"'
)

STEPS = [
    {
        "step": 1,
        "title": "Установка Node.js и скелет проекта",
        "commands": [
            (NODE_PATH + " && node -v && npm -v", "проверка портативного Node v26.15.0 / npm 11.21.3"),
            ("npm install", "установка зависимостей из package.json"),
            ("npm run dev", "запуск API (:3001) и Vite (:5173) через scripts/dev.js"),
            ("npm run build", "production-сборка Vite (dist/)"),
            ("npm test", "юнит-тесты node:test (14 тестов)"),
        ],
    },
    {
        "step": 2,
        "title": "Серверная часть и локальная эмуляция Vercel Functions",
        "commands": [
            ("node scripts/dev-api.js", "локальный API-сервер :3001 (эмуляция serverless)"),
            ("nohup npm run dev > /tmp/dev-all.log 2>&1 &", "фоновый запуск обоих dev-процессов"),
            ("tail -20 /tmp/dev-all.log", "просмотр логов API/Vite"),
            ("bash tests/smoke.sh", "15 curl-проверок контракта /api/rewrite и /api/lead"),
            ("bash tests/rate-limit.sh", "проверка 429 на 4-й запрос (пауза 21 с)"),
            (
                "curl -sS -X POST http://localhost:3001/api/rewrite "
                "-H 'Content-Type: application/json' "
                "-d '{\"text\":\"...100-5000 символов...\",\"style\":\"natural\",\"platform\":\"wb\"}' "
                "-w '\\nHTTP %{http_code}\\n'",
                "ручной вызов rewrite с тестовым телом",
            ),
            (
                "curl -sS -X POST http://localhost:3001/api/lead "
                "-H 'Content-Type: application/json' "
                "-d '{\"name\":\"Тест\",\"phone\":\"+7 900 123-45-67\",\"consent\":true,"
                "\"style\":\"natural\",\"platform\":\"wb\"}'",
                "ручной вызов lead (ожидается 200 и stored:true/false)",
            ),
            (
                "curl -sS -X OPTIONS http://localhost:3001/api/rewrite "
                "-H 'Origin: http://localhost:5173' -i",
                "проверка CORS preflight (204, Access-Control-Allow-Origin)",
            ),
        ],
    },
    {
        "step": 3,
        "title": "Промпты, ключи и прогон 4 стилей",
        "commands": [
            ("node scripts/test-keys.js", "проверка 4 ключей (без вывода значений), OAuth GigaChat, запрос к модели, доступ к Supabase"),
            ("node scripts/test-styles.js wb > test-styles-result.txt 2>&1", "прогон 4 стилей через GigaChat, WB; лог в файле"),
            ("node scripts/test-styles.js ozon", "то же для Ozon (лимит 5000)"),
            ("node scripts/test-styles.js", "то же без площадки (±20% от исходника)"),
            ("grep -aE 'СТИЛЬ:|Длина:|лимит:' test-styles-result.txt", "выборка результатов из лога"),
        ],
    },
    {
        "step": 4,
        "title": "Фронтенд: сборка, проверка в браузере, лид",
        "commands": [
            ("npm run build", "сборка после правок компонентов"),
            (
                "curl -sS -o /dev/null -w 'vite: %{http_code}\\n' http://localhost:5173/",
                "проверка, что Vite отвечает 200",
            ),
            (
                "curl -sS -X POST http://localhost:5173/api/rewrite "
                "-H 'Content-Type: application/json' "
                "-d '{\"text\":\"...\",\"style\":\"natural\",\"platform\":\"wb\"}'",
                "rewrite через прокси Vite → API",
            ),
            (
                "curl -sS -X POST http://localhost:5173/api/lead "
                "-H 'Content-Type: application/json' "
                "-d '{\"name\":\"Тест\",\"phone\":\"+7 900 123-45-67\",\"consent\":true,"
                "\"style\":\"natural\",\"platform\":\"wb\"}'",
                "lead через прокси; подтверждён ответ stored:true",
            ),
            (
                "for pid in $(netstat -ano | grep -E ':3001|:5173' | grep LISTENING | awk '{print $NF}' | sort -u); "
                "do taskkill //PID $pid //F; done",
                "остановка dev-процессов перед перезапуском (сброс rate limit)",
            ),
            (
                "nohup npm run dev > /tmp/dev-all.log 2>&1 & sleep 10 && "
                "curl -sS -o /dev/null -w 'vite: %{http_code}\\n' http://localhost:5173/",
                "перезапуск dev-серверов и проверка готовности",
            ),
            (
                "grep -aE '\\[lead\\]|\\[rewrite\\]' /tmp/dev-all.log | tail -6",
                "логи API: результат rewrite и причина сбоя/успеха lead",
            ),
        ],
    },
    {
        "step": "supabase",
        "title": "Supabase: проверка, миграция прав, RLS",
        "commands": [
            ("node scripts/check-supabase.js", "GET/POST/DELETE-проба таблицы leads через REST"),
            (
                "python - <<'EOF' ... POST /rest/v1/leads с ключом из .env ... EOF",
                "диагностика колонок и прав anon (401 = колонка есть, 400 = колонки нет)",
            ),
            ("-- SQL в Supabase Dashboard -> SQL Editor:", "схема supabase/schema.sql"),
            ("GRANT INSERT ON TABLE public.leads TO anon;", "право вставки для publishable-ключа"),
            (
                "create policy leads_anon_insert on public.leads for insert to anon "
                "with check (consent = true and ...);",
                "RLS-политика анонимной вставки (см. supabase/fix-leads-grant.sql)",
            ),
            ("-- SQL (при необходимости): delete from public.leads where name like 'Тест%';", "очистка тестовых лидов"),
        ],
    },
    {
        "step": "verify",
        "title": "Итоговые проверки",
        "commands": [
            ("npm test", "14/14 pass"),
            ("npm run build", "успешная production-сборка"),
            (
                "grep -rniE 'иван|\\+7|phone|name|client_secret|service_role' /tmp/dev-all.log",
                "проверка, что в логи не попадают ПД и секреты",
            ),
            (
                "grep -rnE 'GIGACHAT_CLIENT_SECRET|SUPABASE_KEY|sb_publishable' src/ public/",
                "проверка, что секретов нет во фронтенде",
            ),
        ],
    },
]


def print_steps(steps):
    for item in steps:
        print("=" * 78)
        print(f"ШАГ {item['step']}: {item['title']}")
        print("=" * 78)
        for cmd, comment in item["commands"]:
            print(f"# {comment}")
            print(cmd)
            print()
        print()


def main():
    parser = argparse.ArgumentParser(description="Справочник команд проекта «Текст по-человечески»")
    parser.add_argument("--step", help="номер шага или 'supabase'/'verify'")
    parser.add_argument("--list", action="store_true", help="показать только список шагов")
    args = parser.parse_args()

    if args.list:
        for item in STEPS:
            print(f"{item['step']}: {item['title']}")
        return 0

    if args.step:
        selected = [s for s in STEPS if str(s["step"]) == str(args.step).lower()]
        if not selected:
            print(f"Шаг {args.step} не найден. Доступно: {[s['step'] for s in STEPS]}")
            return 1
        print_steps(selected)
    else:
        print_steps(STEPS)

    return 0


if __name__ == "__main__":
    sys.exit(main())
