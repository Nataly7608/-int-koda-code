import { Copy, Check } from 'lucide-react'

// Зона результата: редактируемый текст + кнопка «Скопировать» с подтверждением.
export default function ResultPanel({ value, onChange, copied, onCopy }) {
  return (
    <div className="rounded-lg bg-surface p-6 shadow-1 md:p-8">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-display text-[21px] font-extrabold md:text-[24px]">Результат</h2>
        <span className="text-[13px] text-ink-3" aria-live="polite">
          {value.length} символов
        </span>
      </div>

      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label="Результат обработки, можно редактировать"
        className="min-h-[200px] w-full resize-y rounded-md border border-line bg-surface p-4 text-[18px] leading-[1.75] outline-none transition-[border-color,box-shadow] duration-fast focus:border-iris focus:shadow-[var(--ring)] md:min-h-[260px]"
      />

      <div className="mt-4">
        <button
          type="button"
          onClick={onCopy}
          disabled={!value}
          className={`flex min-h-[44px] items-center gap-2 rounded-pill px-6 font-display text-[14px] font-bold tracking-[0.01em] transition-[background-color,box-shadow,transform] duration-base active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 ${
            copied ? 'bg-good-bg text-good-text' : 'border border-[rgba(23,23,28,0.16)] bg-surface text-ink hover:bg-hover'
          }`}
        >
          {copied ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}
          {copied ? 'Скопировано' : 'Скопировать'}
        </button>
      </div>
    </div>
  )
}
