import { useState } from 'react'
import { GlassWater, Info, SlidersHorizontal, Utensils } from 'lucide-react'
import { MAX_PEMBERIAN_HARIAN } from '../api/config'
import { jamLabel, kapital, relatif } from '../lib/format'
import { useToast } from './Toast'
import { Card, Spinner, Switch, cn } from './ui'

function rpcErrorText(e) {
  if (e.status === 408 || e.status === 504) return 'Perangkat tidak menjawab dalam 5 detik. Kemungkinan sedang offline.'
  if (e.status === 409) return 'Perangkat sedang offline.'
  return e.message
}

const NAMA_PERINTAH = { kasihMakan: 'Kasih makan', kasihMinum: 'Kasih minum' }

function BigAction({ icon: Icon, title, sub, onClick, disabled, loading }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || loading}
      className={cn(
        'group flex flex-col items-start gap-3 rounded-2xl border border-line bg-surface p-4 text-left transition',
        'hover:border-accent hover:bg-accent-soft/40',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
        'disabled:pointer-events-none disabled:opacity-50',
      )}
    >
      <span className="grid size-10 place-items-center rounded-xl bg-accent-soft text-accent-ink">
        {loading ? <Spinner className="size-5" /> : <Icon className="size-5" aria-hidden />}
      </span>
      <span>
        <span className="block font-medium">{loading ? 'Mengirim…' : title}</span>
        <span className="block text-[13px] text-muted">{sub}</span>
      </span>
    </button>
  )
}

export default function ControlCard({ api, view, now, onAfterAction, className }) {
  const toast = useToast()
  const [pendingMode, setPendingMode] = useState(null)
  const [busy, setBusy] = useState(null)

  const otomatis = pendingMode ?? view.otomatis
  const hariIni = view.todayEvents.length

  async function setMode(v) {
    setPendingMode(v)
    try {
      await api.saveShared({ mode_otomatis: v })
      toast({
        tone: 'ok',
        title: v ? 'Mode otomatis aktif' : 'Mode manual aktif',
        desc: v
          ? 'Jadwal berjalan sendiri. Tombol makan dan minum dinonaktifkan.'
          : 'Jadwal berhenti. Beri makan dan minum lewat tombol di kartu ini.',
      })
      await onAfterAction()
    } catch (e) {
      toast({ tone: 'bad', title: 'Gagal mengubah mode', desc: e.message })
    } finally {
      setPendingMode(null)
    }
  }

  async function send(method) {
    setBusy(method)
    try {
      const r = await api.rpc(method)
      if (r?.status === 'diterima') {
        toast({
          tone: 'ok',
          title: `${NAMA_PERINTAH[method]}: diterima`,
          desc: 'Perangkat mulai bekerja. Laporan masuk dalam beberapa detik.',
        })
      } else {
        toast({
          tone: 'warn',
          title: `${NAMA_PERINTAH[method]}: ditolak perangkat`,
          desc: r?.alasan ? kapital(r.alasan) + '.' : 'Perangkat tidak memberi alasan.',
        })
      }
    } catch (e) {
      toast({ tone: 'bad', title: 'Perintah tidak sampai', desc: rpcErrorText(e) })
    } finally {
      setBusy(null)
      onAfterAction()
      setTimeout(onAfterAction, 8000)
    }
  }

  const blocked = otomatis
    ? 'Tombol hanya aktif di mode manual, supaya tidak dobel dengan jadwal.'
    : !view.online
      ? 'Perangkat offline. Perintah tidak akan sampai sampai perangkat tersambung lagi.'
      : null

  const cmd = view.latest.perintah_terakhir
  const cmdStatus = view.latest.status_perintah?.value
  const cmdAlasan = view.latest.alasan_perintah

  return (
    <Card title="Kontrol" icon={SlidersHorizontal} className={className}>
      <div className="flex items-center justify-between gap-4 rounded-xl bg-surface-2 p-4">
        <div className="min-w-0">
          <p className="font-medium">Mode otomatis</p>
          <p className="text-[13px] text-muted">
            {otomatis
              ? `Jadwal ${view.jadwal.map(jamLabel).join(' · ')} berjalan sendiri.`
              : 'Jadwal berhenti. Kendali dari tombol di bawah.'}
          </p>
          {!view.modeSynced && pendingMode === null && (
            <p className="mt-1 flex items-center gap-1.5 text-xs text-warn">
              <Spinner className="size-3.5" /> Menunggu perangkat menerapkan
            </p>
          )}
        </div>
        <Switch checked={otomatis} onChange={setMode} disabled={pendingMode !== null} label="Mode otomatis" />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <BigAction
          icon={Utensils}
          title="Kasih makan"
          sub={`1 porsi · ${view.porsi} g`}
          onClick={() => send('kasihMakan')}
          disabled={Boolean(blocked) || busy !== null}
          loading={busy === 'kasihMakan'}
        />
        <BigAction
          icon={GlassWater}
          title="Kasih minum"
          sub="Kuras dan isi air baru"
          onClick={() => send('kasihMinum')}
          disabled={Boolean(blocked) || busy !== null}
          loading={busy === 'kasihMinum'}
        />
      </div>

      {blocked && (
        <p className="flex gap-2 text-[13px] text-muted">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
          {blocked}
        </p>
      )}

      <div className="mt-auto flex flex-col gap-1.5 border-t border-line pt-3 text-[13px]">
        <div className="flex justify-between gap-3">
          <span className="text-muted">Pemberian hari ini</span>
          <span className="num font-medium">
            {hariIni} / {MAX_PEMBERIAN_HARIAN}
          </span>
        </div>
        {cmd && (
          <div className="flex justify-between gap-3">
            <span className="text-muted">Perintah terakhir</span>
            <span className="truncate text-right">
              {NAMA_PERINTAH[cmd.value] || cmd.value}{' '}
              <span className={cmdStatus === 'diterima' ? 'text-ok' : 'text-warn'}>{cmdStatus}</span>
              {cmdStatus === 'ditolak' && cmdAlasan && cmdAlasan.ts === cmd.ts && (
                <span className="text-muted"> ({cmdAlasan.value})</span>
              )}
              <span className="text-muted"> · {relatif(cmd.ts, now)}</span>
            </span>
          </div>
        )}
      </div>
    </Card>
  )
}
