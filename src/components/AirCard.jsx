import { GlassWater, Lock } from 'lucide-react'
import { WL_KOSONG, WL_PENUH } from '../api/config'
import { AIR_LABEL, relatif } from '../lib/format'
import { Badge, Card, Empty } from './ui'

/** Nilai ADC water level -> persen terhadap batas penuh (perkiraan, sensor tidak linier). */
function persen(level) {
  return Math.round(Math.min(100, Math.max(0, (level / WL_PENUH) * 100)))
}

function statusAir(level) {
  if (level >= WL_PENUH) return { teks: 'Penuh', tone: 'ok', warna: 'bg-ok' }
  if (level < WL_KOSONG) return { teks: 'Hampir kosong', tone: 'bad', warna: 'bg-bad' }
  return { teks: 'Cukup', tone: 'accent', warna: 'bg-accent' }
}

export default function AirCard({ view, now, className }) {
  const lv = view.latest.air_level
  const kunci = view.latest.pompa_terkunci?.value === true || view.latest.pompa_terkunci?.value === 'true'
  const isi = view.latest.air_status
  const level = lv ? Number(lv.value) : null
  const st = level != null ? statusAir(level) : null
  const p = level != null ? persen(level) : 0
  const batasKosong = persen(WL_KOSONG)

  return (
    <Card
      title="Air minum"
      icon={GlassWater}
      className={className}
      action={kunci ? <Badge tone="bad">Pompa terkunci</Badge> : st ? <Badge tone={st.tone}>{st.teks}</Badge> : null}
    >
      {level == null ? (
        <Empty title="Belum ada data level air">Muncul setelah perangkat mengirim data (tiap 1 menit).</Empty>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex items-end justify-between gap-3">
            <p className="num font-display text-[30px] font-bold leading-none">
              {p}
              <span className="ml-0.5 text-base font-semibold text-muted">%</span>
            </p>
            <p className="num text-xs text-muted">sensor {level} / {WL_PENUH}</p>
          </div>

          <div
            className="relative h-3 overflow-hidden rounded-full bg-surface-2"
            role="meter"
            aria-label="Level air minum"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={p}
          >
            <div className={`h-full rounded-full transition-all ${st.warna}`} style={{ width: `${p}%` }} />
            <span
              className="absolute inset-y-0 w-px bg-bad/60"
              style={{ left: `${batasKosong}%` }}
              title="Batas isi ulang"
            />
          </div>

          <p className="text-xs text-muted">
            Mode otomatis mengisi ulang saat level di bawah {batasKosong}%. Diperbarui {relatif(lv.ts, now)}.
          </p>

          {isi && (
            <p className="text-[13px]">
              <span className={isi.value === 'gagal_isi' ? 'font-medium text-bad' : 'font-medium'}>
                {AIR_LABEL[isi.value] || isi.value}
              </span>
              <span className="text-muted"> · {relatif(isi.ts, now)}</span>
            </p>
          )}

          {kunci && (
            <p className="flex items-start gap-2 rounded-lg bg-bad-soft px-3 py-2 text-[13px] text-bad">
              <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              Pompa berhenti karena air tidak naik. Cek tandon dan selang, lalu buka kunci lewat RPC resetPompa.
            </p>
          )}
        </div>
      )}
    </Card>
  )
}
