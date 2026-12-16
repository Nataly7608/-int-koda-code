import { useCallback, useEffect, useRef, useState } from 'react'
import { Loader2, Send, UserRound } from 'lucide-react'

import Header from './components/Header.jsx'
import StyleSelector from './components/StyleSelector.jsx'
import PlatformSelector from './components/PlatformSelector.jsx'
import TextPanel from './components/TextPanel.jsx'
import ResultPanel from './components/ResultPanel.jsx'
import LeadForm from './components/LeadForm.jsx'
import ErrorMessage from './components/ErrorMessage.jsx'
import Footer from './components/Footer.jsx'

import { rewriteText, sendLead } from './api/client.js'
import { MIN_TEXT_LENGTH, MAX_TEXT_LENGTH } from './utils/constants.js'
import { validateText, canSubmit, isValidName, isValidPhone } from './utils/validation.js'
import { loadDraft, saveDraft } from './utils/storage.js'

export default function App() {
  const [text, setText] = useState('')
  const [style, setStyle] = useState('natural')
  const [platform, setPlatform] = useState(null)

  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [consent, setConsent] = useState(false)
  const [contactsOpen, setContactsOpen] = useState(false)

  const [result, setResult] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [copied, setCopied] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [hydrated, setHydrated] = useState(false)

  const copyTimer = useRef(null)
  const resultRef = useRef(null)

  // Восстановление формы после F5 (ТЗ F11)
  useEffect(() => {
    const draft = loadDraft()
    if (draft) {
      if (typeof draft.text === 'string') setText(draft.text)
      if (typeof draft.style === 'string') setStyle(draft.style)
      if (draft.platform === 'wb' || draft.platform === 'ozon') setPlatform(draft.platform)
      if (typeof draft.name === 'string') setName(draft.name)
      if (typeof draft.phone === 'string') setPhone(draft.phone)
      if (typeof draft.consent === 'boolean') setConsent(draft.consent)
      if (typeof draft.result === 'string') setResult(draft.result)
      if (typeof draft.contactsOpen === 'boolean') setContactsOpen(draft.contactsOpen)
    }
    // Только после восстановления разрешаем сохранение,
    // иначе первый рендер с пустыми полями затрёт черновик
    setHydrated(true)
  }, [])

  // Сохранение черновика
  useEffect(() => {
    if (!hydrated) return
    saveDraft({ text, style, platform, name, phone, consent, result, contactsOpen })
  }, [hydrated, text, style, platform, name, phone, consent, result, contactsOpen])

  useEffect(() => () => clearTimeout(copyTimer.current), [])

  const textState = validateText(text)
  const contactsValid = canSubmit({ text, name, phone, consent })
  const canRun = contactsValid && !loading

  const handleSubmit = useCallback(async () => {
    setSubmitted(true)
    if (!canRun) return

    setLoading(true)
    setError(null)

    try {
      const data = await rewriteText({ text, style, platform })
      const newResult = data.result || ''
      setResult(newResult)

      // Лид: отправляем после успешной обработки, не блокируя результат (ТЗ 6.3)
      if (isValidName(name) && isValidPhone(phone) && consent) {
        sendLead({ name, phone, consent, platform, style })
      }

      // Плавный скролл к результату
      requestAnimationFrame(() => {
        resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      })
    } catch (err) {
      setError(err.message || 'Не получилось обработать текст. Попробуйте ещё раз.')
    } finally {
      setLoading(false)
    }
  }, [canRun, text, style, platform, name, phone, consent])

  const handleCopy = useCallback(async () => {
    if (!result) return
    try {
      await navigator.clipboard.writeText(result)
    } catch {
      // fallback для старых браузеров и небезопасного контекста
      const ta = document.createElement('textarea')
      ta.value = result
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      try {
        document.execCommand('copy')
      } catch {
        // игнорируем
      }
      document.body.removeChild(ta)
    }
    setCopied(true)
    clearTimeout(copyTimer.current)
    copyTimer.current = setTimeout(() => setCopied(false), 2500)
  }, [result])

  return (
    <div className="min-h-screen bg-cream font-body text-ink">
      <Header />

      <main className="mx-auto w-full max-w-container px-4 py-12 md:py-16">
        <h1 className="max-w-reading font-display text-[26px] font-extrabold leading-[1.2] tracking-[-0.02em] md:text-[32px]">
          Перепишите описание товара за 2 минуты
        </h1>
        <p className="mt-3 max-w-reading text-ink-2">
          Нейротекст → текст, который проходит модерацию WB и Ozon и который покупатели
          дочитывают до конца.
        </p>
        <p className="mt-4 text-[14px] text-ink-3">
          Не вставляйте паспортные данные, пароли и коммерческую тайну.
        </p>

        {/* Настройки */}
        <section className="mt-8 grid gap-8" aria-label="Настройки обработки">
          <StyleSelector value={style} onChange={setStyle} />
          <PlatformSelector value={platform} onChange={setPlatform} />
        </section>

        {/* До / после */}
        <section className="mt-8 grid gap-6 md:grid-cols-2" aria-label="Текст до и после обработки">
          <div className="rounded-lg bg-surface p-6 shadow-1 md:p-8">
            <TextPanel
              id="source-text"
              label="Исходный текст"
              value={text}
              onChange={(v) => {
                setText(v)
                if (error) setError(null)
              }}
              placeholder="Вставьте описание товара из ChatGPT, Claude или вашего черновика"
              counterLabel="Введено"
              maxLength={MAX_TEXT_LENGTH}
              hint={textState.reason}
            />
          </div>

          <div ref={resultRef}>
            {loading ? (
              <div
                className="flex min-h-[260px] flex-col items-center justify-center gap-4 rounded-lg bg-surface p-8 text-center shadow-1"
                aria-live="polite"
              >
                <Loader2 size={28} className="animate-spin text-iris" aria-hidden="true" />
                <p className="text-[16px] text-ink-2">Переписываю… Это займёт до 15 секунд</p>
                <p className="text-[14px] text-ink-3">Можно ничего не трогать и подождать</p>
              </div>
            ) : error ? (
              <ErrorMessage message={error} onRetry={handleSubmit} />
            ) : result ? (
              <ResultPanel value={result} onChange={setResult} copied={copied} onCopy={handleCopy} />
            ) : (
              <div className="flex min-h-[260px] flex-col items-center justify-center rounded-lg bg-surface p-8 text-center shadow-1">
                <h2 className="font-display text-[18px] font-bold">Вставьте текст описания</h2>
                <p className="mt-2 max-w-[36ch] text-[14px] text-ink-2">
                  Скопируйте текст из ChatGPT или Claude и вставьте в поле слева
                </p>
              </div>
            )}
          </div>
        </section>

        {/* Контакты + запуск */}
        <section className="mx-auto mt-8 max-w-reading" aria-label="Контакты и запуск">
          {contactsOpen ? (
            <LeadForm
              name={name}
              phone={phone}
              consent={consent}
              onName={setName}
              onPhone={setPhone}
              onConsent={setConsent}
              submitted={submitted}
            />
          ) : (
            <button
              type="button"
              onClick={() => setContactsOpen(true)}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-pill border border-[rgba(23,23,28,0.16)] bg-surface px-6 font-display text-[14px] font-bold tracking-[0.01em] text-ink transition-[background-color] duration-base hover:bg-hover"
            >
              <UserRound size={18} aria-hidden="true" />
              Показать контакты
            </button>
          )}

          {!contactsOpen && (
            <p className="mt-3 text-center text-[14px] text-ink-3">
              Чтобы запустить обработку, укажите имя, телефон и согласие на обработку данных.
            </p>
          )}

          {contactsOpen && !canRun && textState.valid && (
            <p className="mt-3 text-[14px] text-ink-3">
              Заполните имя, телефон и поставьте галочку согласия — кнопка станет активной.
            </p>
          )}

          <div className="mt-6">
            <button
              type="button"
              onClick={handleSubmit}
              disabled={!canRun}
              className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-pill bg-iris px-8 font-display text-[16px] font-bold tracking-[0.01em] text-white transition-[background-color,box-shadow,transform] duration-base hover:bg-iris-hover hover:shadow-2 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:shadow-none"
            >
              {loading ? (
                <>
                  <Loader2 size={18} className="animate-spin" aria-hidden="true" />
                  Переписываю…
                </>
              ) : (
                <>
                  <Send size={18} aria-hidden="true" />
                  Переписать по-человечески
                </>
              )}
            </button>

            {!textState.valid && text.length > 0 && (
              <p className="mt-3 text-center text-[14px] text-ink-3">
                {textState.reason === 'short'
                  ? `Текст слишком короткий. Минимум ${MIN_TEXT_LENGTH} символов.`
                  : `Текст слишком длинный. Сократите до ${MAX_TEXT_LENGTH} символов.`}
              </p>
            )}
          </div>
        </section>
      </main>

      <footer className="mx-auto max-w-container px-4 pb-8 text-[13px] text-ink-3">
        © 2026 Текст по-человечески ·{' '}
        <a href="/privacy-policy.html" className="text-iris underline">
          Политика обработки ПД
        </a>
      </footer>

      <Footer />
    </div>
  )
}
