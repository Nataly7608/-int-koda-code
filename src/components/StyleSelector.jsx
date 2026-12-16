import { Check } from 'lucide-react'
import { STYLES } from '../utils/constants.js'

// Выбор стиля: radio-группа из карточек. На мобильном — 2 ряда по 2.
export default function StyleSelector({ value, onChange }) {
  return (
    <div>
      <h2 className="mb-4 font-display text-[18px] font-bold">Выберите стиль</h2>
      <div role="radiogroup" aria-label="Стиль обработки" className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {STYLES.map((style) => {
          const active = value === style.code
          return (
            <button
              key={style.code}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(style.code)}
              className={`relative flex min-h-[96px] flex-col items-start gap-1 rounded-md p-4 text-left transition-[background-color,border-color] duration-fast ${
                active
                  ? 'border-2 border-iris bg-iris-soft'
                  : 'border border-line bg-surface hover:border-iris-line'
              }`}
            >
              <span
                className={`font-display text-[15px] font-bold tracking-[0.01em] ${
                  active ? 'text-iris' : 'text-ink'
                }`}
              >
                {style.title}
              </span>
              <span className="text-[13px] leading-[1.4] text-ink-2">{style.hint}</span>
              {active && (
                <Check size={18} className="absolute right-3 top-3 text-iris" aria-hidden="true" />
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
