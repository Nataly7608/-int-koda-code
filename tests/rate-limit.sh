# Проверка rate limit на живом dev-сервере:
# 1-й, 2-й, 3-й запросы проходят проверку лимита (и падают на GigaChat без ключей),
# 4-й в течение часа должен получить HTTP 429.
# Между запросами ждём 21 сек (минимальный интервал — 20 сек).

BASE=${BASE:-http://localhost:3001}
TEXT=$(python -c "print('Кроссовки для бега. ' * 16)")
PAYLOAD="{\"text\":\"$TEXT\",\"style\":\"business\",\"platform\":null}"

for i in 1 2 3 4; do
  code=$(curl -sS --max-time 20 -o /tmp/rl.body -w "%{http_code}" -X POST "$BASE/api/rewrite" \
    -H "Content-Type: application/json" --data-binary "$PAYLOAD")
  echo "запрос $i → HTTP $code  $(cat /tmp/rl.body)"
  if [ "$i" -lt 4 ]; then sleep 21; fi
done

echo
CODE4=$(curl -sS --max-time 20 -o /dev/null -w "%{http_code}" -X POST "$BASE/api/rewrite" \
  -H "Content-Type: application/json" --data-binary "$PAYLOAD")
if [ "$CODE4" = "429" ]; then
  echo "PASS  4-й запрос → 429"
  exit 0
else
  echo "FAIL  4-й запрос → $CODE4 (ожидали 429)"
  exit 1
fi
