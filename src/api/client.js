// Fetch-обёртки к serverless-функциям. К GigaChat и Supabase напрямую не ходим.

import { REQUEST_TIMEOUT_MS } from '../utils/constants.js'

export class ApiError extends Error {
  constructor(message, status, data) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.data = data || null
  }
}

const request = async (url, body) => {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)

  let res
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    })
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new ApiError('Не связались с сервером. Проверьте интернет и попробуйте ещё раз.', 0)
    }
    if (!navigator.onLine) {
      throw new ApiError('Не связались с сервером. Проверьте интернет и попробуйте ещё раз.', 0)
    }
    throw new ApiError('Не связались с сервером. Попробуйте ещё раз.', 0)
  } finally {
    clearTimeout(timer)
  }

  let data = null
  try {
    data = await res.json()
  } catch {
    data = null
  }

  if (!res.ok) {
    const message =
      data && typeof data.error === 'string'
        ? data.error
        : res.status >= 500
          ? 'Что-то пошло не так. Попробуйте ещё раз.'
          : 'Не получилось обработать запрос. Попробуйте ещё раз.'
    throw new ApiError(message, res.status, data)
  }

  return data
}

/** POST /api/rewrite → { result, length } */
export const rewriteText = ({ text, style, platform }) =>
  request('/api/rewrite', { text, style, platform: platform ?? null })

/** POST /api/lead → { ok, stored }. Лид не блокирует результат — ошибки не бросаем. */
export const sendLead = async ({ name, phone, consent, platform, style }) => {
  try {
    return await request('/api/lead', { name, phone, consent, platform: platform ?? null, style })
  } catch {
    return { ok: false, stored: false }
  }
}
