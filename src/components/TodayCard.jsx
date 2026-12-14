import { CalendarClock, Check, Clock, Hourglass, Pause, TriangleAlert, X } from 'lucide-react'
import { detik, gram, jam, jamLabel, porsiTeks, startOfDay } from '../lib/format'
import { LOADCELL } from '../api/config'
import { Badge, Card, Empty, cn } from './ui'

const STATUS = {
  sudah: { label: 'Sudah', tone: 'ok', icon: Check, dot: 'bg-ok' },
  gagal: { label: 'Gagal', tone: 'bad', icon: X, dot: 'bg-bad' },
  terlewat: { label: 'Terlewat', tone: 'warn', icon: TriangleAlert, dot: 'bg-warn' },
  menunggu: { label: 'Menunggu laporan', tone: 'accent', icon: Hourglass, dot: 'bg-accent' },
  nanti: { label: 'Nanti', tone: 'neutral', icon: Clock, dot: 'bg-line' },
  nonaktif: { label: 'Mode manual', tone: 'neutral', icon: Pause, dot: 'bg-line' },
}

function DayBar({ slots, manual, now }) {
  const pos = (ts) => `${(((ts - startOfDay(now)) / 864e5) * 100).toFixed(2)}%`
  return (
    <div className="pt-1" aria-hidden>
      <div className="relative h-2 rounded-full bg-surface-2">
        <div className="absolute inset-y-0 left-0 rounded-full bg-accent-soft" style={{ width: pos(now) }} />
        {slots.map((s) => (
          <span
            key={s.menit}
            className={cn('absolute top-1/2 size-3 -translate-1/2 rounded-full ring-2 ring-surface', STATUS[s.status].dot)}
            style={{ left: pos(s.ts) }}
          />
        ))}
        {manual.map((e) => (
          <span
            key={e.ts}
            className="absolute top-1/2 size-2.5 -translate-1/2 rotate-45 bg-kraft ring-2 ring-surface"
            style={{ left: pos(e.ts) }}
          />
        ))}
        <span className="absolute -top-1 h-4 w-0.5 -translate-x-1/2 rounded bg-ink" style={{ left: pos(now) }} />
      </div>
      <div className="mt-1.5 flex justify-between font-mono text-[11px] text-muted">
        <span>00</span>
        <span>06</span>
        <span>12</span>
        <span>18</span>
        <span>24</span>
      </div>
    </div>
  )
}

export default function TodayCard({ view, now, className }) {
  const manual = view.todayEvents.filter((e) => e.sumber === 'manual')
  const totalGram = view.todayEvents.reduce((a, e) => a + (Number(e.porsi_g) || 0), 0)

  return (
    <Card
      title="Makan hari ini"
      icon={CalendarClock}
      className={className}
      action={<span className="num text-[13px] text-muted">{porsiTeks(totalGram)} keluar</span>}
    >
      <DayBar slots={view.slots} manual={manual} now={now} />

      {view.slots.length === 0 ? (
        <Empty icon={CalendarClock} title="Belum ada jadwal">
          Atur jam makan di kartu Pengaturan jadwal.
        </Empty>
      ) : (
        <ul className="flex flex-col divide-y divide-line">
          {view.slots.map((s) => {
            const st = STATUS[s.status]
            return (
              <li key={s.menit} className="flex items-center gap-3 py-2.5">
                <span className="w-14 font-mono text-[15px] font-medium num">{jamLabel(s.menit)}</span>
                <span className="min-w-0 flex-1 truncate text-[13px] text-muted">
                  {s.event
                    ? LOADCELL
                      ? `${gram(s.event.porsi_g)} · sisa sebelumnya ${gram(s.event.sisa_g)}`
                      : `${porsiTeks(s.event.porsi_g)}${s.event.durasi_buka_ms != null ? ` · pintu ${detik(s.event.durasi_buka_ms)}` : ''}`
                    : s.status === 'terlewat'
                      ? 'Tidak ada laporan dari perangkat'
                      : ''}
                </span>
                <Badge tone={st.tone}>
                  <st.icon className="size-3.5" aria-hidden />
                  {st.label}
                </Badge>
              </li>
            )
          })}
        </ul>
      )}

      {manual.length > 0 && (
        <div className="rounded-xl bg-kraft-soft/60 px-3 py-2 text-[13px]">
          <span className="font-medium text-kraft">Manual {manual.length}×</span>
          <span className="text-muted"> · {manual.map((e) => `${jam(e.ts)} (${porsiTeks(e.porsi_g)})`).join(', ')}</span>
        </div>
      )}
    </Card>
  )
}
