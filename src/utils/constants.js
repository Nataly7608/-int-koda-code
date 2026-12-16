// Константы приложения — единый источник значений валидации и стилей.
// Дублирует api/utils/prompts.js (сервер не доверяем фронту, но и фронт сверяется).

export const MIN_TEXT_LENGTH = 100
export const MAX_TEXT_LENGTH = 5000

export const STYLES = [
  { code: 'natural', title: 'Естественный', hint: 'Живой язык, без штампов и канцелярита' },
  { code: 'simple', title: 'Простой', hint: 'Короткие предложения, базовые слова' },
  { code: 'warm', title: 'Тёплый', hint: 'С заботой о покупателе, мягкий тон' },
  { code: 'business', title: 'Деловой', hint: 'Факты и цифры, без эмоций' },
]

export const PLATFORMS = [
  { code: 'wb', title: 'WB', hint: 'Лимит описания: до 1000 символов' },
  { code: 'ozon', title: 'Ozon', hint: 'Лимит описания: до 5000 символов' },
  { code: null, title: 'Не выбрано', hint: 'Без ограничений площадки' },
]

export const PLATFORM_LIMITS = {
  wb: 1000,
  ozon: 5000,
}

export const PHONE_DIGITS = 11 // +7XXXXXXXXXX
export const REQUEST_TIMEOUT_MS = 20000 // клиентский таймаут чуть больше серверного 15с
