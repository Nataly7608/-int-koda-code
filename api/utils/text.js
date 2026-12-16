// Нормализация ответа модели и проверка длины результата.
// ТЗ 5.4: чистый текст без markdown, без обрамляющих кавычек,
// без множественных пустых строк. Всё, что вернула модель, —
// только текст, markdown не рендерится и не интерпретируется.

/**
 * Приводит ответ модели к чистому тексту.
 * @param {string} raw
 * @returns {string}
 */
export const normalizeAiOutput = (raw) => {
  if (typeof raw !== 'string') return ''

  let text = raw.replace(/\r\n?/g, '\n')

  // Кодовые блоки: убрать обрамление ```lang ... ```
  text = text.replace(/```[a-zA-Z-]*\n?/g, '').replace(/```/g, '')

  // Жирный/курсив/зачёркивание и инлайн-код
  text = text.replace(/\*\*\*(.+?)\*\*\*/g, '$1')
  text = text.replace(/\*\*(.+?)\*\*/g, '$1')
  text = text.replace(/__(.+?)__/g, '$1')
  text = text.replace(/(^|\s)\*(\S[^*\n]*?)\*(?=\s|$)/g, '$1$2')
  text = text.replace(/(^|\s)_(\S[^_\n]*?)_(?=\s|$)/g, '$1$2')
  text = text.replace(/~~(.+?)~~/g, '$1')
  text = text.replace(/`([^`\n]+)`/g, '$1')

  // Ссылки markdown [текст](url) → текст
  text = text.replace(/\[([^\]\n]+)\]\((?:[^)\s]+)\)/g, '$1')

  const lines = text.split('\n').map((line) => {
    let l = line

    // Заголовки #, ##, ### в начале строки
    l = l.replace(/^\s{0,3}#{1,6}\s+/, '')
    // Цитаты > в начале строки
    l = l.replace(/^\s{0,3}>\s?/, '')
    // Маркеры списка: - / * / + / • / – / — в начале строки
    l = l.replace(/^\s{0,6}[-*+•–—]\s+/, '')
    // Нумерованные списки: "1. ", "1) "
    l = l.replace(/^\s{0,6}\d{1,2}[.)]\s+/, '')
    // Горизонтальные линии
    if (/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/.test(l)) return ''
    // Остатки непарных маркеров в начале строки
    l = l.replace(/^\s{0,6}\*\s*/, '')

    return l.replace(/[ \t]+$/g, '')
  })

  text = lines.join('\n')

  // Обрамляющие кавычки вокруг всего результата
  text = text.trim()
  const pairs = [
    ['"', '"'],
    ['«', '»'],
    ["'", "'"],
    ['“', '”'],
    ['„', '“'],
  ]
  for (const [open, close] of pairs) {
    if (text.length > 2 && text.startsWith(open) && text.endsWith(close)) {
      const inner = text.slice(open.length, text.length - close.length)
      // Снимаем кавычки, только если внутри нет таких же кавычек в начале/конце
      if (!inner.includes(open + open)) {
        text = inner.trim()
        break
      }
    }
  }

  // Схлопнуть более двух пустых строк подряд
  text = text.replace(/\n{3,}/g, '\n\n')
  // Убрать пустые строки в начале и в конце
  text = text.replace(/^\n+/, '').replace(/\n+$/, '')
  // Убрать пробелы в конце строк
  text = text
    .split('\n')
    .map((l) => l.replace(/[ \t]+$/, ''))
    .join('\n')

  return text.trim()
}

/**
 * Проверка длины результата относительно площадки.
 * @param {string} result
 * @param {'wb'|'ozon'|null} platform
 * @param {number} sourceLength
 * @returns {{ok: true} | {ok: false, reason: 'too_long', limit: number, length: number}}
 */
export const validateResultLength = (result, platform, sourceLength) => {
  const length = result.length

  if (platform === 'wb' && length > 1000) {
    return { ok: false, reason: 'too_long', limit: 1000, length }
  }
  if (platform === 'ozon' && length > 5000) {
    return { ok: false, reason: 'too_long', limit: 5000, length }
  }
  if (!platform && sourceLength > 0) {
    const min = Math.floor(sourceLength * 0.8)
    const max = Math.ceil(sourceLength * 1.2)
    if (length < min || length > max) {
      return { ok: false, reason: 'out_of_range', limit: max, min, length }
    }
  }

  return { ok: true }
}

// Сообщение пользователю для ошибки длины
export const lengthErrorMessage = (check, platform) => {
  if (check.reason === 'too_long') {
    const where = platform === 'wb' ? 'Wildberries' : platform === 'ozon' ? 'Ozon' : 'площадки'
    return `Текст не уложился в лимит ${where}: получилось ${check.length} символов при лимите ${check.limit}. Сократите исходный текст и попробуйте снова.`
  }
  return `Длина результата сильно отличается от исходника (получилось ${check.length} символов при ожидаемых ${check.min}–${check.limit}). Попробуйте ещё раз или выберите площадку.`
}
