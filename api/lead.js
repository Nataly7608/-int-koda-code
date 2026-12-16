// POST /api/lead — запись лида в Supabase (таблица leads).
// Вход: { name, phone, consent, platform, style }
// Правило ТЗ 6.3: если Supabase недоступен — лид не блокирует результат,
// возвращаем 200, факт сбоя пишем в лог БЕЗ персональных данных.

import { handlePreflight, requirePost, readJsonBody, sendError, sendJson } from './utils/http.js'
import { isValidStyle, isValidPlatform, STYLES, PLATFORMS } from './utils/prompts.js'

const NAME_MAX = 100
const PHONE_MIN_DIGITS = 10
const PHONE_MAX_DIGITS = 15

const normalizePhoneDigits = (phone) => String(phone).replace(/\D/g, '')

// Телефон: допускаем +7/8/цифры, проверяем количество цифр
const isValidPhone = (phone) => {
  if (typeof phone !== 'string') return false
  const digits = normalizePhoneDigits(phone)
  return digits.length >= PHONE_MIN_DIGITS && digits.length <= PHONE_MAX_DIGITS
}

const isValidName = (name) =>
  typeof name === 'string' && name.trim().length >= 1 && name.trim().length <= NAME_MAX

// Только через Supabase REST API (PostgREST), без конкатенированного SQL.
const insertLead = async (row) => {
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_KEY

  if (!url || !key) {
    return { ok: false, reason: 'supabase_not_configured' }
  }

  // Параметризованная вставка: тело JSON, данные не интерпретируются как SQL
  const response = await fetch(`${url.replace(/\/$/, '')}/rest/v1/leads`, {
    method: 'POST',
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal',
    },
    body: JSON.stringify(row),
    signal: AbortSignal.timeout(8000),
  })

  if (!response.ok) {
    return { ok: false, reason: `supabase_${response.status}` }
  }
  return { ok: true }
}

export default async function handler(req, res) {
  if (handlePreflight(req, res)) return
  if (!requirePost(req, res)) return

  try {
    let body
    try {
      body = await readJsonBody(req)
    } catch (err) {
      if (err.status === 413) {
        sendError(res, 413, 'Запрос слишком большой.')
        return
      }
      sendError(res, 400, 'Некорректный запрос.')
      return
    }

    const { name, phone, consent, platform, style } = body || {}

    // Валидация — серверная, фронтенду не доверяем
    if (!isValidName(name)) {
      sendError(res, 400, 'Укажите имя.')
      return
    }
    if (!isValidPhone(phone)) {
      sendError(res, 400, 'Проверьте номер телефона.')
      return
    }
    if (consent !== true) {
      sendError(res, 400, 'Нужно согласие на обработку персональных данных.')
      return
    }
    if (style !== undefined && style !== null && !isValidStyle(style)) {
      sendError(res, 400, `Стиль должен быть одним из: ${STYLES.join(', ')}.`)
      return
    }
    const platformValue =
      platform === 'wb' || platform === 'ozon' ? platform : null
    if (platform !== undefined && platform !== null && !PLATFORMS.includes(platform)) {
      sendError(res, 400, 'Площадка должна быть wb, ozon или пустой.')
      return
    }

    const row = {
      name: name.trim(),
      phone: String(phone).trim(),
      consent: true,
      platform: platformValue,
      style: isValidStyle(style) ? style : null,
    }

    const write = await insertLead(row)
    if (!write.ok) {
      // Лог без ПД: ни имени, ни телефона
      console.error('[lead] write_failed', { reason: write.reason })
    }

    // Лид не блокирует главную функцию — всегда 200
    sendJson(res, 200, { ok: true, stored: write.ok })
  } catch (err) {
    console.error('[lead] unhandled', { code: err?.message })
    // Даже при непредвиденной ошибке не ломаем пользователя
    sendJson(res, 200, { ok: true, stored: false })
  }
}
