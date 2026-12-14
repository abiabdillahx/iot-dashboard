import { useState } from 'react'
import { Download, TrendingUp } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useThemeColors } from '../lib/hooks'
import { AIR_LABEL, SUMBER_LABEL, angka, detik, downloadText, kiraGram, startOfDay, tanggal, toCSV, waktuLengkap } from '../lib/format'
import { Badge, Button, Card, Empty } from './ui'

const HARI = 14

/** Total pakan perkiraan per hari, 14 hari terakhir (hari tanpa pemberian = 0). */
function perHari(events, now) {
  const s0 = startOfDay(now)
  const rows = []
  for (let i = HARI - 1; i >= 0; i--) rows.push({ ts: s0 - i * 864e5, total: 0, kali: 0 })
  for (const e of events) {
    if (e.status_makan !== 'sukses') continue
    const r = rows.find((x) => e.ts >= x.ts && e.ts < x.ts + 864e5)
    if (r) {
      r.total += Number(e.porsi_g) || 0
      r.kali++
    }
  }
  return rows.map((r) => ({ ...r, total: Math.round(r.total) }))
}

function Tip({ active, payload }) {
  if (!active || !payload?.length) return null
  const r = payload[0].payload
  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-md">
      <p className="mb-1 font-medium">{tanggal(r.ts)}</p>
      <p className="num">
        {kiraGram(r.total)} · {r.kali}× pemberian
      </p>
    </div>
  )
}

export default function HistoryCard({ view, now, className }) {
  const c = useThemeColors()
  const [semua, setSemua] = useState(false)
  const events = view.events
  const chart = perHari(events, now)
  const targetHarian = view.porsi * view.jadwal.length

  const rows = semua ? events : events.slice(0, 10)

  return (
    <Card
      title="Riwayat pemberian"
      icon={TrendingUp}
      className={className}
      action={
        <Button
          variant="outline"
          size="sm"
          icon={Download}
          disabled={!events.length}
          onClick={() => downloadText(`catfeed-riwayat-${new Date().toISOString().slice(0, 10)}.csv`, toCSV(events))}
        >
          CSV
        </Button>
      }
    >
      {events.length === 0 ? (
        <Empty title="Belum ada riwayat">Riwayat 30 hari terakhir akan muncul di sini.</Empty>
      ) : (
        <>
          <div>
            <p className="mb-2 text-[13px] text-muted">
              Total pakan yang dikeluarkan per hari, {HARI} hari terakhir. Angkanya perkiraan dari lama pintu dibuka,
              bukan hasil timbang. Garis putus-putus = target harian ({angka(targetHarian)} g).
            </p>
            <div className="h-[160px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chart} margin={{ top: 6, right: 0, left: -18, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke={c.line} strokeDasharray="3 3" />
                  <XAxis
                    dataKey="ts"
                    tickFormatter={(ts) => tanggal(ts)}
                    tick={{ fill: c.muted, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    minTickGap={24}
                  />
                  <YAxis
                    tickFormatter={(v) => `${v} g`}
                    tick={{ fill: c.muted, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={52}
                  />
                  {targetHarian > 0 && <ReferenceLine y={targetHarian} stroke={c.muted} strokeDasharray="4 4" />}
                  <Tooltip content={<Tip />} cursor={{ fill: c.line, opacity: 0.4 }} />
                  <Bar dataKey="total" radius={[4, 4, 0, 0]} maxBarSize={18}>
                    {chart.map((r) => (
                      <Cell key={r.ts} fill={targetHarian && r.total < targetHarian * 0.5 ? c.warn : c.accent} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="-mx-5 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-[13px]">
              <thead className="text-xs text-muted">
                <tr className="border-b border-line">
                  <th className="px-5 py-2 font-medium">Waktu</th>
                  <th className="py-2 font-medium">Sumber</th>
                  <th className="py-2 text-right font-medium">Porsi</th>
                  <th className="py-2 text-right font-medium">Pintu dibuka</th>
                  <th className="py-2 pl-4 font-medium">Air</th>
                  <th className="px-5 py-2 text-right font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="num">
                {rows.map((e) => (
                  <tr key={e.ts} className="border-b border-line last:border-0">
                    <td className="whitespace-nowrap px-5 py-2.5">{waktuLengkap(e.ts, now)}</td>
                    <td className="py-2.5">{SUMBER_LABEL[e.sumber] || e.sumber || '–'}</td>
                    <td className="py-2.5 text-right">{kiraGram(e.porsi_g)}</td>
                    <td className="py-2.5 text-right">{detik(e.durasi_buka_ms)}</td>
                    <td className="py-2.5 pl-4 text-muted">{AIR_LABEL[e.air_status] || e.air_status || '–'}</td>
                    <td className="px-5 py-2.5 text-right">
                      <Badge tone={e.status_makan === 'sukses' ? 'ok' : 'bad'}>
                        {e.status_makan === 'sukses' ? 'Sukses' : 'Gagal'}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {events.length > 10 && (
            <Button variant="ghost" size="sm" className="self-center" onClick={() => setSemua((v) => !v)}>
              {semua ? 'Tampilkan 10 terakhir' : `Tampilkan semua (${events.length})`}
            </Button>
          )}
        </>
      )}
    </Card>
  )
}
