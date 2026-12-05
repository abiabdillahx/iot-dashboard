import { Bell, ShieldCheck } from 'lucide-react'
import { relatif } from '../lib/format'
import { Badge, Card, Empty } from './ui'

const SEVERITY = {
  CRITICAL: { label: 'Kritis', tone: 'bad' },
  MAJOR: { label: 'Tinggi', tone: 'bad' },
  MINOR: { label: 'Sedang', tone: 'warn' },
  WARNING: { label: 'Peringatan', tone: 'warn' },
  INDETERMINATE: { label: 'Info', tone: 'neutral' },
}

export default function AlarmCard({ view, now, className }) {
  const list = view.alarms
  return (
    <Card
      title="Alarm aktif"
      icon={Bell}
      className={className}
      action={list.length > 0 ? <Badge tone="warn">{list.length}</Badge> : null}
    >
      {list.length === 0 ? (
        <Empty icon={ShieldCheck} title="Tidak ada alarm aktif">
          Alarm baru juga dikirim ke Telegram.
        </Empty>
      ) : (
        <ul className="flex flex-col gap-2">
          {list.map((a) => {
            const s = SEVERITY[a.severity] || SEVERITY.INDETERMINATE
            return (
              <li key={a.id} className="flex items-start justify-between gap-3 rounded-xl bg-surface-2 px-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{a.type}</p>
                  <p className="text-xs text-muted">Sejak {relatif(a.createdTime, now)}</p>
                </div>
                <Badge tone={s.tone}>{s.label}</Badge>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}
