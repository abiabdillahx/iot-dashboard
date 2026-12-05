import { useState } from 'react'
import { Cat, LogOut, RefreshCw } from 'lucide-react'
import { relatif } from '../lib/format'
import { Badge, Button, cn } from './ui'

export default function Header({ api, view, now, onLogout, onRefresh }) {
  const [spin, setSpin] = useState(false)

  async function refresh() {
    setSpin(true)
    try {
      await onRefresh()
    } finally {
      setSpin(false)
    }
  }

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[1280px] items-center gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent text-on-accent">
            <Cat className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="truncate font-display text-[17px] font-semibold leading-tight tracking-tight">Catfeed</p>
            <p className="truncate text-xs text-muted">{api.device.name}</p>
          </div>
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-2">
          {api.mode === 'demo' && (
            <span className="hidden sm:block">
              <Badge tone="kraft">Mode demo</Badge>
            </span>
          )}
          <span
            className={cn(
              'inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-[13px]',
            )}
            title={view.lastActivity ? `Aktivitas terakhir ${relatif(view.lastActivity, now)}` : undefined}
          >
            <span className={cn('size-2 rounded-full', view.online ? 'bg-ok' : 'bg-bad')} aria-hidden />
            <span className="font-medium">{view.online ? 'Online' : 'Offline'}</span>
            {view.lastActivity && (
              <span className="hidden text-muted md:inline">· {relatif(view.lastActivity, now)}</span>
            )}
          </span>
          <Button variant="ghost" size="sm" onClick={refresh} aria-label="Muat ulang data" className="px-2">
            <RefreshCw className={cn('size-4', spin && 'animate-spin')} aria-hidden />
          </Button>
          <span className="hidden max-w-[16ch] truncate text-[13px] text-muted lg:block">{api.user?.name}</span>
          <Button variant="outline" size="sm" icon={LogOut} onClick={onLogout}>
            <span className="hidden sm:inline">Keluar</span>
          </Button>
        </div>
      </div>
    </header>
  )
}
