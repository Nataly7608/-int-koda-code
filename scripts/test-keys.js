// Проверка ключей и связи с GigaChat / Supabase.
// Запуск: node scripts/test-keys.js
// Значения ключей не печатаются — только факт наличия и результат связи.

import { getGigaChatToken, invalidateGigaChatToken } from '../api/utils/token.js'
import { RUSSIAN_TRUSTED_ROOT_CA } from '../api/utils/gigachatCa.js'
import https from 'node:https'

// Переиспользуем загрузку .env из dev-сервера
import fs from 'node:fs'
import path from 'node:path'

const loadEnv = () => {
  const envPath = path.resolve('.env')
  if (!fs.existsSync(envPath)) return false
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/)
  for (const line of lines) {
    const t = line.trim()
    if (!t || t.startsWith('#') || !t.includes('=')) continue
    const eq = t.indexOf('=')
    const key = t.slice(0, eq).trim()
    let value = t.slice(eq + 1).trim()
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1)
    }
    if (!(key in process.env)) process.env[key] = value
  }
  return true
}

const has = (v) => Boolean(v) && !v.startsWith('your_')

const mask = (v) => (v ? `${v.slice(0, 4)}…${v.slice(-2)} (длина ${v.length})` : '—')

loadEnv()

const keys = {
  GIGACHAT_CLIENT_ID: process.env.GIGACHAT_CLIENT_ID,
  GIGACHAT_CLIENT_SECRET: process.env.GIGACHAT_CLIENT_SECRET,
  SUPABASE_URL: process.env.SUPABASE_URL,
  SUPABASE_KEY: process.env.SUPABASE_KEY,
}

console.log('=== Наличие ключей в .env ===')
let allPresent = true
for (const [name, value] of Object.entries(keys)) {
  const ok = has(value)
  if (!ok) allPresent = false
  console.log(`${ok ? 'OK ' : 'НЕТ'} ${name}: ${ok ? mask(value) : 'не задан'}`)
}

let failed = false

// --- GigaChat: OAuth ---
console.log('\n=== GigaChat: OAuth (ngw.devices.sberbank.ru:9443) ===')
if (has(keys.GIGACHAT_CLIENT_ID) && has(keys.GIGACHAT_CLIENT_SECRET)) {
  try {
    const token = await getGigaChatToken()
    console.log(`OK   токен получен: ${token.slice(0, 6)}… (длина ${token.length})`)
  } catch (err) {
    failed = true
    console.log(`FAIL ${err.message} — ${err.userMessage || err.message}`)
  }
} else {
  console.log('SKIP нет ключей GigaChat')
}

// --- GigaChat: реальное обращение к модели (короткий тест) ---
console.log('\n=== GigaChat: тестовый запрос к модели ===')
if (has(keys.GIGACHAT_CLIENT_ID) && has(keys.GIGACHAT_CLIENT_SECRET)) {
  const payload = JSON.stringify({
    model: process.env.GIGACHAT_MODEL || 'GigaChat',
    messages: [{ role: 'user', content: 'Ответь одним словом: готов' }],
    stream: false,
    max_tokens: 50,
  })
  const req = https.request(
    {
      host: 'gigachat.devices.sberbank.ru',
      port: 443,
      path: '/api/v1/chat/completions',
      method: 'POST',
      timeout: 20000,
      ca: [RUSSIAN_TRUSTED_ROOT_CA],
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${await getGigaChatToken().catch(() => '')}`,
        'Content-Length': Buffer.byteLength(payload),
      },
    },
    (res) => {
      const chunks = []
      res.on('data', (c) => chunks.push(c))
      res.on('end', () => {
        const raw = Buffer.concat(chunks).toString('utf8')
        if (res.statusCode === 200) {
          try {
            const data = JSON.parse(raw)
            const answer = data?.choices?.[0]?.message?.content?.trim()
            console.log(`OK   модель ответила: «${answer}»`)
          } catch {
            failed = true
            console.log('FAIL ответ не распарсился')
          }
        } else {
          failed = true
          console.log(`FAIL HTTP ${res.statusCode}: ${raw.slice(0, 200)}`)
        }
        checkSupabase()
      })
    },
  )
  req.on('error', (e) => {
    failed = true
    console.log(`FAIL ${e.message}`)
    checkSupabase()
  })
  req.write(payload)
  req.end()
} else {
  console.log('SKIP нет ключей GigaChat')
  checkSupabase()
}

function checkSupabase() {
  console.log('\n=== Supabase: доступ к таблице leads ===')
  if (!has(keys.SUPABASE_URL) || !has(keys.SUPABASE_KEY)) {
    console.log('SKIP нет ключей Supabase')
    finish()
    return
  }
  // Читаем 1 строку (без записи теста, чтобы не засорять таблицу)
  fetch(`${keys.SUPABASE_URL.replace(/\/$/, '')}/rest/v1/leads?select=id&limit=1`, {
    headers: {
      apikey: keys.SUPABASE_KEY,
      Authorization: `Bearer ${keys.SUPABASE_KEY}`,
    },
    signal: AbortSignal.timeout(10000),
  })
    .then(async (res) => {
      if (res.ok) {
        const rows = await res.json()
        console.log(`OK   таблица leads доступна (строк в выборке: ${rows.length})`)
      } else if (res.status === 404) {
        failed = true
        console.log('FAIL таблица leads не найдена — выполните supabase/schema.sql в SQL Editor')
      } else {
        failed = true
        console.log(`FAIL HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`)
      }
      finish()
    })
    .catch((e) => {
      failed = true
      console.log(`FAIL ${e.message}`)
      finish()
    })
}

function finish() {
  console.log(`\nИтого: ${failed ? 'ЕСТЬ ОШИБКИ' : 'ВСЁ В ПОРЯДКЕ'}`)
  process.exit(failed ? 1 : 0)
}
