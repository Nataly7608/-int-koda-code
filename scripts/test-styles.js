// Прогон тестового текста через все 4 стиля (Шаг 3 — калибровка промптов).
// Запуск: node scripts/test-styles.js [платформа]
// Печатает системный промпт, пользовательское сообщение и результат модели.
// Значения ключей не печатаются.

import fs from 'node:fs'
import path from 'node:path'
import { requestCompletion } from '../api/utils/gigachat.js'
import {
  getSystemPrompt,
  buildUserMessage,
  STYLE_META,
  STYLES,
} from '../api/utils/prompts.js'
import { normalizeAiOutput, validateResultLength, lengthErrorMessage } from '../api/utils/text.js'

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

const platform = (process.argv[2] || 'wb').toLowerCase()
const platformValue = platform === 'wb' || platform === 'ozon' ? platform : null

const TEXT =
  'Инновационное решение для вашего комфорта с высококачественными материалами. ' +
  'Данный продукт обладает уникальными характеристиками, которые обеспечивают максимальное удобство использования в повседневной жизни. ' +
  'Современный дизайн гармонично вписывается в любой интерьер. ' +
  'Благодаря передовым технологиям производства, изделие отличается долговечностью и надёжностью.'

const TEMPERATURE = { natural: 0.75, simple: 0.6, warm: 0.8, business: 0.5 }

const line = (c = '─') => console.log(c.repeat(78))

console.log(`Площадка: ${platformValue ?? 'не выбрана'}`)
console.log(`Длина исходника: ${TEXT.length} символов`)
console.log(`Стилей: ${STYLES.length}`)
line('═')

const results = []

for (const style of STYLES) {
  const systemPrompt = getSystemPrompt(style, platformValue, TEXT.length)
  const userMessage = buildUserMessage(TEXT)

  console.log(`\n\nСТИЛЬ: ${STYLE_META[style].title} (${style})`)
  console.log(`Подпись: ${STYLE_META[style].hint}`)
  line()
  console.log('--- СИСТЕМНЫЙ ПРОМПТ ---')
  console.log(systemPrompt)
  line()
  console.log('--- ПОЛЬЗОВАТЕЛЬСКОЕ СООБЩЕНИЕ ---')
  console.log(userMessage)
  line()

  const startedAt = Date.now()
  try {
    const raw = await requestCompletion({
      systemPrompt,
      userMessage,
      temperature: TEMPERATURE[style],
      maxTokens: platformValue === 'ozon' ? 3000 : 1500,
    })
    const result = normalizeAiOutput(raw)
    const ms = Date.now() - startedAt
    const check = validateResultLength(result, platformValue, TEXT.length)

    console.log('--- РЕЗУЛЬТАТ МОДЕЛИ ---')
    console.log(result)
    line()
    console.log(
      `Длина: ${result.length} симв. | время: ${(ms / 1000).toFixed(1)} c | ` +
        `лимит: ${check.ok ? 'OK' : lengthErrorMessage(check, platformValue)}`,
    )

    // Проверка на markdown
    const mdIssues = []
    if (/\*\*/.test(result)) mdIssues.push('**')
    if (/(^|\n)\s*#{1,6}\s/.test(result)) mdIssues.push('#')
    if (/(^|\n)\s*[-*+]\s/.test(result)) mdIssues.push('маркер списка')
    if (/```/.test(result)) mdIssues.push('```')
    console.log(`markdown: ${mdIssues.length ? 'ЕСТЬ ' + mdIssues.join(', ') : 'чисто'}`)

    results.push({ style, result, length: result.length, ms, ok: check.ok })
  } catch (err) {
    console.log('ОШИБКА:', err.message, '|', err.userMessage || '')
    results.push({ style, error: err.message })
  }
}

line('═')
console.log('\nСВОДКА')
for (const r of results) {
  if (r.error) {
    console.log(`${r.style.padEnd(9)} — ОШИБКА: ${r.error}`)
  } else {
    console.log(
      `${r.style.padEnd(9)} — ${String(r.length).padStart(4)} симв., ${(r.ms / 1000).toFixed(1)} c, ` +
        `лимит ${r.ok ? 'OK' : 'ПРОБЛЕМА'}`,
    )
  }
}
console.log('\nТексты рядом:')
for (const r of results) {
  if (r.error) continue
  console.log(`\n[${STYLE_META[r.style].title}]\n${r.result}`)
}
