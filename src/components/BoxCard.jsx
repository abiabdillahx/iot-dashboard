import { Droplets, Package, Thermometer } from 'lucide-react'
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useThemeColors } from '../lib/hooks'
import { angka, jam, relatif } from '../lib/format'
import { Badge, Card, Empty } from './ui'

const RH_BATAS = 70
const SUHU_BATAS = 35

function Tip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  const v = Object.fromEntries(payload.map((p) => [p.dataKey, p.value]))
  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-md">
      <p className="mb-1 font-medium">Pukul {jam(label)}</p>
      {v.temp != null && <p className="num">Suhu {angka(v.temp)}°C</p>}
      {v.rh != null && <p className="num">RH {angka(v.rh)}%</p>}
    </div>
  )
}

function Reading({ icon: Icon, label, value, unit, alert }) {
  return (
    <div className="min-w-0 rounded-xl bg-surface-2 p-3.5">
      <p className="flex items-center gap-1.5 text-xs text-muted">
        <Icon className="size-3.5" aria-hidden />
        {label}
      </p>
      <p className={`num mt-1 font-display text-[30px] font-bold leading-none ${alert ? 'text-warn' : ''}`}>
        {value == null ? '–' : angka(value)}
        <span className="ml-0.5 text-base font-semibold text-muted">{unit}</span>
      </p>
    </div>
  )
}

export default function BoxCard({ view, now, className }) {
  const c = useThemeColors()
  const t = view.latest.temp_box
  const h = view.latest.rh_box
  const lembap = h?.value > RH_BATAS
  const panas = t?.value > SUHU_BATAS
  const rows = view.box24

  return (
    <Card
      title="Box pakan"
      icon={Package}
      className={className}
      action={
        panas ? (
          <Badge tone="bad">Terlalu panas</Badge>
        ) : lembap ? (
          <Badge tone="warn">Lembap</Badge>
        ) : t || h ? (
          <Badge tone="ok">Aman</Badge>
        ) : null
      }
    >
      <div className="grid gap-4 md:grid-cols-[200px_minmax(0,1fr)]">
        <div className="grid grid-cols-2 gap-2 md:grid-cols-1">
          <Reading icon={Thermometer} label="Suhu" value={t?.value} unit="°C" alert={panas} />
          <Reading icon={Droplets} label="Kelembapan" value={h?.value} unit="%" alert={lembap} />
          <p className="col-span-2 text-xs text-muted md:col-span-1">
            {t ? `Diperbarui ${relatif(t.ts, now)}. ` : ''}Pakan kering cepat apek di atas {RH_BATAS}% RH.
          </p>
        </div>

        <div className="min-w-0">
          <div className="mb-2 flex items-center gap-4 text-xs text-muted">
            <span className="flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded" style={{ background: c.kraft }} /> Suhu
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded" style={{ background: c.accent }} /> RH
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-4 border-t border-dashed" style={{ borderColor: c.warn }} /> Batas lembap
            </span>
            <span className="ml-auto">24 jam, rata-rata per jam</span>
          </div>
          {rows.length < 2 ? (
            <Empty title="Belum cukup data">Grafik muncul setelah ada data beberapa jam.</Empty>
          ) : (
            <div className="h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={rows} margin={{ top: 6, right: 0, left: -14, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke={c.line} strokeDasharray="3 3" />
                  <XAxis
                    dataKey="ts"
                    type="number"
                    scale="time"
                    domain={['dataMin', 'dataMax']}
                    tickFormatter={jam}
                    tick={{ fill: c.muted, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    minTickGap={40}
                  />
                  <YAxis
                    yAxisId="t"
                    domain={[(min) => Math.floor(min - 1), (max) => Math.ceil(max + 1)]}
                    tickFormatter={(v) => `${v}°`}
                    tick={{ fill: c.muted, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={44}
                  />
                  <YAxis
                    yAxisId="h"
                    orientation="right"
                    domain={[40, 90]}
                    tickFormatter={(v) => `${v}%`}
                    tick={{ fill: c.muted, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={38}
                  />
                  <ReferenceLine yAxisId="h" y={RH_BATAS} stroke={c.warn} strokeDasharray="4 4" />
                  <Tooltip content={<Tip />} cursor={{ stroke: c.line }} />
                  <Line yAxisId="t" type="monotone" dataKey="temp" stroke={c.kraft} strokeWidth={2} dot={false} />
                  <Line yAxisId="h" type="monotone" dataKey="rh" stroke={c.accent} strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </Card>
  )
}
