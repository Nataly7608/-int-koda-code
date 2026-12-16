import { Sparkles } from 'lucide-react'

export default function Header() {
  return (
    <header className="sticky top-0 z-10 border-b border-line-soft bg-surface">
      <div className="mx-auto flex h-[68px] w-full max-w-container items-center px-4">
        <div className="flex items-center gap-2">
          <Sparkles size={22} className="text-iris" aria-hidden="true" />
          <span className="font-display text-[18px] font-extrabold tracking-[-0.02em]">
            Текст по-человечески
          </span>
        </div>
      </div>
    </header>
  )
}
