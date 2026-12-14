import { useState } from 'react'
import { Download, TrendingUp } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useThemeColors } from '../lib/hooks'
import { AIR_LABEL, SUMBER_LABEL, detik, downloadText, gram, jam, tanggal, toCSV, waktuLengkap } from '../lib/format'
import { Badge, Button, Card, Empty } from './ui'

const BATAS_SISA = 50

function pctSisa(e) {
  const target = Number(e.target_porsi_g)
  if (!target || e.sisa_g == null) return null
  return Math.round((Number(e.sisa_g) / target) * 100)
}

function Tip({ active, payload }) {
  if (!active || !payload?.length) return null
  const e = payload[0].payload
  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-md">
      <p className="mb-1 font-medium">
        {tanggal(e.ts)} {jam(e.ts)}
      </p>
      <p className="num">
        Sisa {gram(e.sisa_g)} ({e.pct}% porsi)
      </p>
    </div>
  )
}

// Varian testing (VITE_LOADCELL=true): grafik sisa makanan dari load cell.
export default function HistoryCardLoadCell({ view, now, className }) {
  const c = useThemeColors()
  const [semua, setSemua] = useState(false)
  const events = view.events

  const chart = events
    .slice(0, 21)
    .map((e) => ({ ...e, pct: pctSisa(e) }))
    .filter((e) => e.pct != null)
    .reverse()

  const rows = semua ? events : events.slice(0, 10)

  return (
    <Card
      title="Riwayat dan nafsu makan"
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
              Sisa makanan saat jadwal berikutnya, dalam % porsi. Sisa di atas {BATAS_SISA}% tiga kali berturut-turut
              bisa jadi tanda nafsu makan turun.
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
                    domain={[0, 100]}
                    ticks={[0, 50, 100]}
                    tickFormatter={(v) => `${v}%`}
                    tick={{ fill: c.muted, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={44}
                  />
                  <ReferenceLine y={BATAS_SISA} stroke={c.warn} strokeDasharray="4 4" />
                  <Tooltip content={<Tip />} cursor={{ fill: c.line, opacity: 0.4 }} />
                  <Bar dataKey="pct" radius={[4, 4, 0, 0]} maxBarSize={18}>
                    {chart.map((e) => (
                      <Cell key={e.ts} fill={e.pct > BATAS_SISA ? c.warn : c.accent} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="-mx-5 overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-[13px]">
              <thead className="text-xs text-muted">
                <tr className="border-b border-line">
                  <th className="px-5 py-2 font-medium">Waktu</th>
                  <th className="py-2 font-medium">Sumber</th>
                  <th className="py-2 text-right font-medium">Porsi</th>
                  <th className="py-2 text-right font-medium">Sisa</th>
                  <th className="py-2 text-right font-medium">Pintu</th>
                  <th className="py-2 pl-4 font-medium">Air</th>
                  <th className="px-5 py-2 text-right font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="num">
                {rows.map((e) => (
                  <tr key={e.ts} className="border-b border-line last:border-0">
                    <td className="whitespace-nowrap px-5 py-2.5">{waktuLengkap(e.ts, now)}</td>
                    <td className="py-2.5">{SUMBER_LABEL[e.sumber] || e.sumber || '–'}</td>
                    <td className="py-2.5 text-right">{gram(e.porsi_g)}</td>
                    <td className="py-2.5 text-right">{gram(e.sisa_g)}</td>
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
