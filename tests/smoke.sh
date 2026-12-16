# Проверка API на локальном dev-сервере (порт 3001) с помощью curl.
# Запуск: bash tests/smoke.sh  (сервер должен быть запущен: npm run dev:api)

BASE=${BASE:-http://localhost:3001}
PASS=0
FAIL=0

check() {
  local name="$1" expected="$2" actual="$3" body="$4"
  if [ "$expected" = "$actual" ]; then
    echo "PASS  $name (HTTP $actual)"
    PASS=$((PASS+1))
  else
    echo "FAIL  $name (ожидали $expected, получили $actual)"
    echo "      body: $body"
    FAIL=$((FAIL+1))
  fi
}

post() { # url json
  curl -sS --max-time 20 -o /tmp/smoke.body -w "%{http_code}" -X POST "$BASE$1" \
    -H "Content-Type: application/json" --data-binary "$2"
}
body() { cat /tmp/smoke.body; }

TEXT300=$(python -c "print('Кроссовки для бега. ' * 16)")
TEXT99=$(python -c "print('а' * 99)")
TEXT5001=$(python -c "print('а' * 5001)")

# --- /api/rewrite ---
check "rewrite: текст <100 → 400" 400 \
  "$(post /api/rewrite "{\"text\":\"$TEXT99\",\"style\":\"natural\",\"platform\":null}")"

check "rewrite: текст >5000 → 400" 400 \
  "$(post /api/rewrite "{\"text\":\"$TEXT5001\",\"style\":\"natural\",\"platform\":null}")"

check "rewrite: неверный стиль → 400" 400 \
  "$(post /api/rewrite "{\"text\":\"$TEXT300\",\"style\":\"other\",\"platform\":null}")"

check "rewrite: без стиля → 400" 400 \
  "$(post /api/rewrite "{\"text\":\"$TEXT300\",\"platform\":null}")"

check "rewrite: неверная площадка → 400" 400 \
  "$(post /api/rewrite "{\"text\":\"$TEXT300\",\"style\":\"natural\",\"platform\":\"avito\"}")"

check "rewrite: не текст → 400" 400 \
  "$(post /api/rewrite "{\"text\":123,\"style\":\"natural\",\"platform\":null}")"

check "rewrite: битый JSON → 400" 400 \
  "$(post /api/rewrite "{not json")"

check "rewrite: GET → 405" 405 \
  "$(curl -sS --max-time 10 -o /tmp/smoke.body -w '%{http_code}' "$BASE/api/rewrite")"

check "rewrite: OPTIONS → 204" 204 \
  "$(curl -sS --max-time 10 -o /dev/null -w '%{http_code}' -X OPTIONS "$BASE/api/rewrite" -H 'Origin: http://localhost:5173')"

# Валидный запрос без ключей GigaChat → 5xx с понятной ошибкой, не зависание
CODE=$(post /api/rewrite "{\"text\":\"$TEXT300\",\"style\":\"natural\",\"platform\":null}")
if [ "$CODE" -ge 500 ]; then
  echo "PASS  rewrite: валидный без ключей GigaChat → $CODE (ожидаемо, env не задан)"
  echo "      body: $(body)"
  PASS=$((PASS+1))
else
  echo "FAIL  rewrite: валидный без ключей GigaChat → $CODE (ожидали 5xx)"
  echo "      body: $(body)"
  FAIL=$((FAIL+1))
fi

# --- /api/lead ---
check "lead: без имени → 400" 400 \
  "$(post /api/lead '{"phone":"+7 900 123-45-67","consent":true}')"

check "lead: плохой телефон → 400" 400 \
  "$(post /api/lead '{"name":"Иван","phone":"123","consent":true}')"

check "lead: без согласия → 400" 400 \
  "$(post /api/lead '{"name":"Иван","phone":"+7 900 123-45-67","consent":false}')"

check "lead: неверный стиль → 400" 400 \
  "$(post /api/lead '{"name":"Иван","phone":"+7 900 123-45-67","consent":true,"style":"x"}')"

# Валидный лид без Supabase → 200 (лид не блокирует)
CODE=$(post /api/lead '{"name":"Иван","phone":"+7 900 123-45-67","consent":true,"style":"warm","platform":"wb"}')
check "lead: валидный без Supabase → 200" 200 "$CODE"
echo "      body: $(body)"

echo
echo "Итого: PASS=$PASS FAIL=$FAIL"
[ "$FAIL" -eq 0 ]
