import { Droplets, History, Utensils } from 'lucide-react'
import { AIR_LABEL, SUMBER_LABEL, angka, detik, gram, kiraGram, relatif, waktuLengkap } from '../lib/format'
import { LOADCELL } from '../api/config'
import { Badge, Card, Empty } from './ui'

function Stat({ label, value, sub }) {
  return (
    <div className="min-w-0 rounded-xl bg-surface-2 px-3 py-2.5">
      <p className="text-xs text-muted">{label}</p>
      <p className="num mt-0.5 truncate font-display text-[19px] font-semibold">{value}</p>
      {sub && <p className="truncate text-xs text-muted">{sub}</p>}
    </div>
  )
}

export default function LastFeedCard({ view, now, className }) {
  const e = view.events[0]
  const air = view.latest.air_status

  return (
    <Card title="Pemberian terakhir" icon={History} className={className}>
      {!e ? (
        <Empty icon={Utensils} title="Belum ada riwayat">
          Laporan muncul setelah perangkat memberi makan pertama kali.
        </Empty>
      ) : (
        <>
          <div>
            <p className="font-display text-[30px] font-bold leading-none tracking-tight">{relatif(e.ts, now)}</p>
            <p className="mt-2 flex flex-wrap items-center gap-2 text-[13px] text-muted">
              {waktuLengkap(e.ts, now)}
              <Badge tone={e.sumber === 'manual' ? 'kraft' : e.sumber === 'failsafe' ? 'warn' : 'accent'}>
                {SUMBER_LABEL[e.sumber] || e.sumber}
              </Badge>
              {e.status_makan === 'gagal' && <Badge tone="bad">Gagal</Badge>}
            </p>
          </div>
          {LOADCELL ? (
            <div className="grid grid-cols-2 gap-2">
              <Stat
                label="Porsi keluar (ditimbang)"
                value={gram(e.porsi_g)}
                sub={[
                  e.target_porsi_g ? `target ${angka(e.target_porsi_g)} g` : null,
                  e.durasi_buka_ms != null ? `pintu ${detik(e.durasi_buka_ms)}` : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              />
              <Stat
                label="Sisa sebelumnya"
                value={gram(e.sisa_g)}
                sub={
                  e.target_porsi_g && e.sisa_g != null
                    ? `${Math.round((e.sisa_g / e.target_porsi_g) * 100)}% dari porsi`
                    : null
                }
              />
            </div>
          ) : (
          <div className="grid grid-cols-2 gap-2">
            <Stat
              label="Porsi (perkiraan)"
              value={kiraGram(e.porsi_g)}
              sub={e.target_porsi_g ? `target ${angka(e.target_porsi_g)} g` : null}
            />
            <Stat
              label="Pintu dibuka"
              value={detik(e.durasi_buka_ms)}
              sub={view.laju ? `takaran ${angka(view.laju)} g/dtk` : 'takaran belum dikalibrasi'}
            />
          </div>
          )}
        </>
      )}
      {air && (
        <div className="mt-auto flex items-center gap-2 border-t border-line pt-3 text-[13px]">
          <Droplets className="size-4 text-accent" aria-hidden />
          <span className={air.value === 'gagal_isi' ? 'font-medium text-bad' : 'font-medium'}>
            {AIR_LABEL[air.value] || air.value}
          </span>
          <span className="text-muted">· {relatif(air.ts, now)}</span>
        </div>
      )}
    </Card>
  )
}
