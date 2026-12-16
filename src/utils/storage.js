// Сохранение и восстановление формы в localStorage (ТЗ F11: форма переживает F5).

const KEY = 'text-po-chelovecheski:draft'

export const loadDraft = () => {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const data = JSON.parse(raw)
    if (typeof data !== 'object' || data === null) return null
    return data
  } catch {
    return null
  }
}

export const saveDraft = (data) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(data))
  } catch {
    // localStorage может быть недоступен (приватный режим) — не ломаем приложение
  }
}

export const clearDraft = () => {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // игнорируем
  }
}
