// Проверка состояния Supabase: существует ли таблица leads, можно ли писать.
// Запуск: node scripts/check-supabase.js
// Значения ключей не печатаются.

import fs from 'node:fs'
import path from 'node:path'

const loadEnv = () => {
  const p = path.resolve('.env')
  if (!fs.existsSync(p)) return
  for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
    const t = line.trim()
    if (!t || t.startsWith('#') || !t.includes('=')) continue
    const eq = t.indexOf('=')
    const k = t.slice(0, eq).trim()
    let v = t.slice(eq + 1).trim()
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1)
    if (!(k in process.env)) process.env[k] = v
  }
}
loadEnv()

const url = (process.env.SUPABASE_URL || '').replace(/\/$/, '')
const key = process.env.SUPABASE_KEY || ''
const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }

console.log('URL задан:', Boolean(url), '| KEY задан:', Boolean(key))

// 1. Чтение
try {
  const res = await fetch(`${url}/rest/v1/leads?select=id&limit=1`, { headers, signal: AbortSignal.timeout(10000) })
  const text = await res.text()
  console.log('GET  /rest/v1/leads →', res.status, text.slice(0, 200))
} catch (e) {
  console.log('GET  ошибка:', e.message)
}

// 2. Запись тестовой строки
const probe = { name: 'Проверка связи', phone: '+7 900 000-00-00', consent: true, platform: 'wb', style: 'natural' }
try {
  const res = await fetch(`${url}/rest/v1/leads`, {
    method: 'POST',
    headers: { ...headers, Prefer: 'return=representation' },
    body: JSON.stringify(probe),
    signal: AbortSignal.timeout(10000),
  })
  const text = await res.text()
  console.log('POST /rest/v1/leads →', res.status, text.slice(0, 300))

  // 3. Если запись удалась и вернулся id — удаляем тестовую строку
  if (res.ok) {
    try {
      const rows = JSON.parse(text)
      const id = rows?.[0]?.id
      if (id) {
        const del = await fetch(`${url}/rest/v1/leads?id=eq.${id}`, { method: 'DELETE', headers, signal: AbortSignal.timeout(10000) })
        console.log('DELETE тестовой строки →', del.status)
      }
    } catch (e) {
      console.log('не удалось удалить тестовую строку:', e.message)
    }
  }
} catch (e) {
  console.log('POST ошибка:', e.message)
}
