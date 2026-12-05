import { createContext, useCallback, useContext, useState } from 'react'
import { CircleCheck, CircleX, Info, TriangleAlert, X } from 'lucide-react'
import { cn } from './ui'

const ToastCtx = createContext(() => {})
export const useToast = () => useContext(ToastCtx)

const TONE = {
  ok: { icon: CircleCheck, cls: 'text-ok' },
  warn: { icon: TriangleAlert, cls: 'text-warn' },
  bad: { icon: CircleX, cls: 'text-bad' },
  info: { icon: Info, cls: 'text-accent' },
}

export function ToastProvider({ children }) {
  const [items, setItems] = useState([])
  const close = useCallback((id) => setItems((x) => x.filter((i) => i.id !== id)), [])
  const push = useCallback(
    (t) => {
      const id = Math.random().toString(36).slice(2)
      setItems((x) => [...x.slice(-3), { id, tone: 'info', ...t }])
      setTimeout(() => close(id), t.duration || 5000)
    },
    [close],
  )

  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div
        className="fixed bottom-4 right-4 z-50 flex w-[min(380px,calc(100vw-2rem))] flex-col gap-2"
        aria-live="polite"
      >
        {items.map((i) => {
          const { icon: Icon, cls } = TONE[i.tone] || TONE.info
          return (
            <div
              key={i.id}
              className="toast-in flex items-start gap-3 rounded-xl border border-line bg-surface p-3.5 shadow-lg"
            >
              <Icon className={cn('mt-0.5 size-5 shrink-0', cls)} aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{i.title}</p>
                {i.desc && <p className="mt-0.5 text-[13px] text-muted">{i.desc}</p>}
              </div>
              <button
                type="button"
                onClick={() => close(i.id)}
                className="rounded-md p-0.5 text-muted hover:text-ink"
                aria-label="Tutup"
              >
                <X className="size-4" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastCtx.Provider>
  )
}
