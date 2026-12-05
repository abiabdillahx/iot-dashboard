import { LoaderCircle } from 'lucide-react'

export function cn(...a) {
  return a.filter(Boolean).join(' ')
}

export function Card({ title, icon: Icon, action, children, className }) {
  return (
    <section
      className={cn(
        'flex min-w-0 flex-col gap-4 rounded-2xl border border-line bg-surface p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)]',
        className,
      )}
    >
      {(title || action) && (
        <header className="flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 font-display text-[17px] font-semibold tracking-tight">
            {Icon && <Icon className="size-[18px] text-muted" aria-hidden />}
            {title}
          </h2>
          {action}
        </header>
      )}
      {children}
    </section>
  )
}

const BTN_VARIANT = {
  primary: 'bg-accent text-on-accent hover:brightness-110',
  outline: 'border border-line bg-surface text-ink hover:bg-surface-2',
  ghost: 'text-muted hover:bg-surface-2 hover:text-ink',
}
const BTN_SIZE = {
  sm: 'h-8 gap-1.5 px-3 text-[13px]',
  md: 'h-10 gap-2 px-4 text-sm',
}

export function Button({ variant = 'primary', size = 'md', loading, icon: Icon, children, className, ...props }) {
  return (
    <button
      type="button"
      {...props}
      disabled={loading || props.disabled}
      className={cn(
        'inline-flex items-center justify-center rounded-xl font-medium transition',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
        'disabled:pointer-events-none disabled:opacity-50',
        BTN_VARIANT[variant],
        BTN_SIZE[size],
        className,
      )}
    >
      {loading ? <Spinner className="size-4" /> : Icon ? <Icon className="size-4" aria-hidden /> : null}
      {children}
    </button>
  )
}

export function Switch({ checked, onChange, disabled, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-60',
        checked ? 'bg-accent' : 'bg-line',
      )}
    >
      <span
        className={cn(
          'inline-block size-5 rounded-full bg-white shadow transition-transform',
          checked ? 'translate-x-6' : 'translate-x-1',
        )}
      />
    </button>
  )
}

const BADGE_TONE = {
  neutral: 'border-line bg-surface-2 text-muted',
  accent: 'border-transparent bg-accent-soft text-accent-ink',
  ok: 'border-transparent bg-ok-soft text-ok',
  warn: 'border-transparent bg-warn-soft text-warn',
  bad: 'border-transparent bg-bad-soft text-bad',
  kraft: 'border-transparent bg-kraft-soft text-kraft',
}

export function Badge({ tone = 'neutral', children, className }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium',
        BADGE_TONE[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}

export function Spinner({ className }) {
  return <LoaderCircle className={cn('animate-spin', className)} aria-hidden />
}

export function Empty({ icon: Icon, title, children }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line px-4 py-8 text-center">
      {Icon && <Icon className="size-6 text-muted" aria-hidden />}
      <p className="text-sm font-medium">{title}</p>
      {children && <p className="max-w-[32ch] text-[13px] text-muted">{children}</p>}
    </div>
  )
}

export const inputClass =
  'h-10 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink num ' +
  'focus:border-accent focus:outline-2 focus:outline-offset-0 focus:outline-accent/30'
