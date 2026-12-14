// Halaman uji aktuator: gerakkan tiap servo dan nyalakan pompa lewat RPC dua arah.
// Perangkat menjalankan perintah di callback RPC-nya lalu membalas diterima/ditolak.
import { useEffect, useState } from 'react'
import {
  CircleCheck,
  CircleX,
  Droplets,
  History,
  Info,
  MoveHorizontal,
  Scale,
  ShieldAlert,
  TriangleAlert,
  Wrench,
} from 'lucide-react'
import { LAJU_MAX, LAJU_MIN, TAKARAN_MS_MAX, TAKARAN_MS_MIN } from '../api/config'
import { angka, kapital, rpcErrorText } from '../lib/format'
import { useToast } from './Toast'
import { Badge, Button, Card, Spinner, cn, inputClass } from './ui'

const SERVO = [
  { id: 'flap', nama: 'Servo pintu', fungsi: 'Membuka pintu depan hopper untuk mengeluarkan pakan.' },
  { id: 'tilt', nama: 'Servo tilt', fungsi: 'Memiringkan mangkuk untuk membuang sisa pakan.' },
]
const SUDUT_CEPAT = [0, 45, 90, 135, 180]
const DURASI_CEPAT = [500, 1000, 2000, 5000]

const jamDetik = (ts) =>
  new Date(ts).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })

function useRpcLog() {
  const [log, setLog] = useState([])
  const tambah = (e) => setLog((x) => [e, ...x].slice(0, 30))
  return [log, tambah]
}

function hasilDari(r) {
  if (r?.status === 'diterima') return { tone: 'ok', teks: 'diterima' }
  if (r?.status === 'ditolak') return { tone: 'warn', teks: `ditolak: ${r.alasan || 'tanpa alasan'}` }
  return { tone: 'bad', teks: r?.error || 'balasan tidak dikenal' }
}

function ServoCard({ servo, kirim, terkunci }) {
  const [sudut, setSudut] = useState(90)
  const [terakhir, setTerakhir] = useState(null)
  const [busy, setBusy] = useState(false)

  async function gerak(nilai = sudut) {
    setBusy(true)
    const r = await kirim('ujiServo', { servo: servo.id, sudut: nilai })
    if (r?.status === 'diterima') setTerakhir(r.sudut ?? nilai)
    setBusy(false)
  }

  const valid = Number.isInteger(sudut) && sudut >= 0 && sudut <= 180

  return (
    <Card
      title={servo.nama}
      icon={MoveHorizontal}
      action={terakhir != null && <Badge tone="ok">Posisi {terakhir}°</Badge>}
    >
      <p className="-mt-2 text-[13px] text-muted">{servo.fungsi}</p>

      <div className="flex items-center gap-3">
        <input
          type="range"
          min={0}
          max={180}
          step={1}
          value={valid ? sudut : 0}
          onChange={(e) => setSudut(Number(e.target.value))}
          className="h-2 flex-1 cursor-pointer accent-[var(--accent)]"
          aria-label={`Sudut ${servo.nama}`}
        />
        <div className="relative w-24">
          <input
            type="number"
            min={0}
            max={180}
            value={Number.isNaN(sudut) ? '' : sudut}
            onChange={(e) => setSudut(e.target.value === '' ? NaN : Number(e.target.value))}
            className={cn(inputClass, 'pr-7', !valid && 'border-bad')}
            aria-label={`Sudut ${servo.nama} dalam derajat`}
          />
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted">°</span>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {SUDUT_CEPAT.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => {
              setSudut(s)
              gerak(s)
            }}
            disabled={terkunci || busy}
            className={cn(
              'num h-8 min-w-12 rounded-lg border border-line px-2 text-[13px] font-medium transition',
              'hover:border-accent hover:bg-accent-soft/50 disabled:pointer-events-none disabled:opacity-50',
              terakhir === s && 'border-accent bg-accent-soft text-accent-ink',
            )}
          >
            {s}°
          </button>
        ))}
      </div>

      <Button onClick={() => gerak()} loading={busy} disabled={terkunci || !valid} className="mt-auto">
        Gerakkan ke {valid ? `${sudut}°` : '…'}
      </Button>
      {!valid && <p className="-mt-2 text-xs text-bad">Sudut harus bilangan bulat 0–180.</p>}
    </Card>
  )
}

function PompaCard({ kirim, terkunci }) {
  const [ms, setMs] = useState(1000)
  const [busy, setBusy] = useState(false)
  const [nyalaSampai, setNyalaSampai] = useState(0)
  const [, setTick] = useState(0)

  const sisa = Math.max(0, nyalaSampai - Date.now())
  useEffect(() => {
    if (!sisa) return
    const t = setInterval(() => setTick((x) => x + 1), 100)
    return () => clearInterval(t)
  }, [sisa])

  async function nyalakan() {
    setBusy(true)
    const r = await kirim('ujiPompa', { ms })
    if (r?.status === 'diterima') setNyalaSampai(Date.now() + (r.ms ?? ms))
    setBusy(false)
  }

  const valid = Number.isInteger(ms) && ms >= 100 && ms <= 5000

  return (
    <Card
      title="Pompa air (relay)"
      icon={Droplets}
      action={sisa > 0 ? <Badge tone="accent">Menyala · {(sisa / 1000).toFixed(1)} dtk</Badge> : <Badge>Mati</Badge>}
    >
      <p className="-mt-2 text-[13px] text-muted">
        Menyalakan pompa selama durasi tertentu, lalu mati sendiri. Maksimal 5 detik.
      </p>
      <p className="flex gap-2 rounded-xl bg-warn-soft px-3 py-2 text-[13px] text-warn">
        <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
        Pastikan tangki berisi air dan ujung selang mengarah ke mangkuk. Pompa yang menyala kering bisa rusak.
      </p>

      <div className="flex flex-wrap items-center gap-1.5">
        {DURASI_CEPAT.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => setMs(d)}
            className={cn(
              'num h-8 rounded-lg border border-line px-2.5 text-[13px] font-medium transition hover:border-accent',
              ms === d && 'border-accent bg-accent-soft text-accent-ink',
            )}
          >
            {d / 1000} dtk
          </button>
        ))}
        <div className="relative ml-auto w-28">
          <input
            type="number"
            min={100}
            max={5000}
            step={100}
            value={Number.isNaN(ms) ? '' : ms}
            onChange={(e) => setMs(e.target.value === '' ? NaN : Number(e.target.value))}
            className={cn(inputClass, 'pr-9', !valid && 'border-bad')}
            aria-label="Durasi pompa dalam milidetik"
          />
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted">ms</span>
        </div>
      </div>

      <Button onClick={nyalakan} loading={busy} disabled={terkunci || !valid || sisa > 0} className="mt-auto">
        {sisa > 0 ? 'Pompa sedang menyala' : `Nyalakan ${valid ? (ms / 1000).toLocaleString('id-ID') + ' detik' : ''}`}
      </Button>
      {!valid && <p className="-mt-2 text-xs text-bad">Durasi 100–5000 ms.</p>}
    </Card>
  )
}

const TAKARAN_CEPAT = [1000, 2000, 3000, 5000]

/**
 * Kalibrasi takaran waktu (pengganti load cell).
 * Buka pintu selama N ms, timbang pakan yang keluar pakai timbangan dapur, ulangi beberapa kali,
 * lalu simpan rata-rata laju (g/detik) ke shared attribute laju_g_per_s.
 */
function KalibrasiCard({ api, view, kirim, terkunci, onAfterAction, className }) {
  const toast = useToast()
  const [ms, setMs] = useState(2000)
  const [busy, setBusy] = useState(false)
  const [bukaSampai, setBukaSampai] = useState(0)
  const [menunggu, setMenunggu] = useState(null) // ms percobaan yang belum ditimbang
  const [gramIn, setGramIn] = useState('')
  const [coba, setCoba] = useState([]) // [{ ms, g, laju }]
  const [saving, setSaving] = useState(false)
  const [, setTick] = useState(0)

  const sisa = Math.max(0, bukaSampai - Date.now())
  useEffect(() => {
    if (!sisa) return
    const t = setInterval(() => setTick((x) => x + 1), 100)
    return () => clearInterval(t)
  }, [sisa])

  async function buka() {
    setBusy(true)
    const r = await kirim('ujiTakaran', { ms })
    if (r?.status === 'diterima') {
      const d = r.ms ?? ms
      setBukaSampai(Date.now() + d)
      setMenunggu(d)
      setGramIn('')
    }
    setBusy(false)
  }

  const g = Number(gramIn.replace(',', '.'))
  const gramValid = gramIn !== '' && Number.isFinite(g) && g > 0 && g < 2000
  function catat() {
    if (!gramValid || !menunggu) return
    setCoba((x) => [...x, { ms: menunggu, g, laju: g / (menunggu / 1000) }])
    setMenunggu(null)
    setGramIn('')
  }

  const rata = coba.length ? coba.reduce((a, c) => a + c.laju, 0) / coba.length : null
  const lajuBaru = rata != null ? Math.round(rata * 100) / 100 : null
  const lajuValid = lajuBaru != null && lajuBaru >= LAJU_MIN && lajuBaru <= LAJU_MAX
  const sebaran = coba.length > 1 ? Math.max(...coba.map((c) => c.laju)) - Math.min(...coba.map((c) => c.laju)) : 0
  const msValid = Number.isInteger(ms) && ms >= TAKARAN_MS_MIN && ms <= TAKARAN_MS_MAX

  async function simpan() {
    if (!lajuValid) return
    setSaving(true)
    try {
      await api.saveShared({ laju_g_per_s: lajuBaru })
      toast({ tone: 'ok', title: 'Takaran disimpan', desc: `${angka(lajuBaru)} g/dtk. Perangkat menerapkannya begitu menerima pembaruan.` })
      setCoba([])
      await onAfterAction()
    } catch (e) {
      toast({ tone: 'bad', title: 'Gagal menyimpan', desc: e.message })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card
      title="Kalibrasi takaran pakan"
      icon={Scale}
      className={className}
      action={
        view.laju ? (
          view.lajuSynced ? (
            <Badge tone="ok">Sekarang {angka(view.laju)} g/dtk</Badge>
          ) : (
            <Badge tone="warn">
              <Spinner className="size-3" /> Menunggu perangkat
            </Badge>
          )
        ) : (
          <Badge tone="warn">Belum dikalibrasi</Badge>
        )
      }
    >
      <p className="-mt-2 text-[13px] text-muted">
        Porsi dihitung dari lama pintu dibuka: <b>porsi = takaran × lama buka</b>. Taruh wadah kosong di bawah pipa
        luncur, buka pintu, lalu timbang pakan yang keluar pakai timbangan dapur. Ulangi 3 kali biar rata-ratanya pas.
        Hopper harus terisi minimal setengah, karena makin kosong biasanya makin pelan.
      </p>

      <div className="flex flex-wrap items-center gap-1.5">
        {TAKARAN_CEPAT.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => setMs(d)}
            className={cn(
              'num h-8 rounded-lg border border-line px-2.5 text-[13px] font-medium transition hover:border-accent',
              ms === d && 'border-accent bg-accent-soft text-accent-ink',
            )}
          >
            {d / 1000} dtk
          </button>
        ))}
        <div className="relative ml-auto w-28">
          <input
            type="number"
            min={TAKARAN_MS_MIN}
            max={TAKARAN_MS_MAX}
            step={100}
            value={Number.isNaN(ms) ? '' : ms}
            onChange={(e) => setMs(e.target.value === '' ? NaN : Number(e.target.value))}
            className={cn(inputClass, 'pr-9', !msValid && 'border-bad')}
            aria-label="Lama pintu dibuka dalam milidetik"
          />
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted">ms</span>
        </div>
      </div>

      <Button onClick={buka} loading={busy} disabled={terkunci || !msValid || sisa > 0 || menunggu != null}>
        {sisa > 0
          ? `Pintu terbuka · ${(sisa / 1000).toFixed(1)} dtk`
          : `1. Buka pintu ${msValid ? (ms / 1000).toLocaleString('id-ID') + ' detik' : ''}`}
      </Button>
      {!msValid && <p className="-mt-2 text-xs text-bad">Lama buka {TAKARAN_MS_MIN}–{TAKARAN_MS_MAX} ms.</p>}

      {menunggu != null && sisa === 0 && (
        <div className="flex flex-col gap-2 rounded-xl bg-surface-2 p-3">
          <label className="text-[13px] font-medium" htmlFor="gram-takaran">
            2. Berat pakan yang keluar ({angka(menunggu / 1000)} dtk)
          </label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <input
                id="gram-takaran"
                type="text"
                inputMode="decimal"
                value={gramIn}
                onChange={(e) => setGramIn(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && catat()}
                className={cn(inputClass, 'pr-7')}
                placeholder="misal 21,5"
              />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted">g</span>
            </div>
            <Button onClick={catat} disabled={!gramValid}>
              Catat
            </Button>
            <Button variant="outline" onClick={() => setMenunggu(null)}>
              Batal
            </Button>
          </div>
        </div>
      )}

      {coba.length > 0 && (
        <div className="flex flex-col gap-2">
          <ul className="flex flex-col divide-y divide-line text-[13px]">
            {coba.map((c, i) => (
              <li key={i} className="num flex items-center gap-3 py-1.5">
                <span className="text-muted">Percobaan {i + 1}</span>
                <span>
                  {angka(c.g)} g / {angka(c.ms / 1000)} dtk
                </span>
                <span className="ml-auto font-medium">{angka(Math.round(c.laju * 100) / 100)} g/dtk</span>
                <button
                  type="button"
                  className="text-xs text-muted hover:text-bad"
                  onClick={() => setCoba((x) => x.filter((_, j) => j !== i))}
                  aria-label={`Hapus percobaan ${i + 1}`}
                >
                  hapus
                </button>
              </li>
            ))}
          </ul>
          {rata != null && sebaran > rata * 0.25 && (
            <p className="flex gap-2 rounded-xl bg-warn-soft px-3 py-2 text-[13px] text-warn">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              Hasilnya beda jauh antar percobaan. Cek pakan nyangkut di lantai hopper atau pintu, lalu ulangi.
            </p>
          )}
          <Button onClick={simpan} loading={saving} disabled={!lajuValid}>
            3. Simpan takaran {lajuBaru != null ? `${angka(lajuBaru)} g/dtk` : ''}
            {coba.length > 1 ? ` (rata-rata ${coba.length} percobaan)` : ''}
          </Button>
          {lajuBaru != null && !lajuValid && (
            <p className="-mt-1 text-xs text-bad">
              Takaran harus {LAJU_MIN}–{LAJU_MAX} g/dtk. Cek lagi angka timbangannya.
            </p>
          )}
          {lajuValid && (
            <p className="-mt-1 text-xs text-muted">
              Porsi {view.porsi} g nanti = pintu dibuka ± {angka(Math.round((view.porsi / lajuBaru) * 10) / 10)} detik.
            </p>
          )}
        </div>
      )}
    </Card>
  )
}

function LogCard({ log, className }) {
  return (
    <Card title="Log perintah" icon={History} className={className}>
      {log.length === 0 ? (
        <p className="text-[13px] text-muted">
          Belum ada perintah. Balasan perangkat untuk setiap perintah muncul di sini.
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-line text-[13px]">
          {log.map((e) => (
            <li key={e.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
              <span className="num text-muted">{jamDetik(e.ts)}</span>
              <code className="font-mono text-[12px]">
                {e.method}({JSON.stringify(e.params)})
              </code>
              <span
                className={cn(
                  'flex items-center gap-1 font-medium',
                  e.tone === 'ok' ? 'text-ok' : e.tone === 'warn' ? 'text-warn' : 'text-bad',
                )}
              >
                {e.tone === 'ok' ? (
                  <CircleCheck className="size-3.5" aria-hidden />
                ) : (
                  <CircleX className="size-3.5" aria-hidden />
                )}
                {e.teks}
              </span>
              <span className="num ml-auto text-muted">{e.durasi} ms</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

export default function UjiPage({ api, view, onAfterAction }) {
  const toast = useToast()
  const [log, tambahLog] = useRpcLog()
  const [ubahMode, setUbahMode] = useState(false)

  async function kirim(method, params) {
    const t0 = performance.now()
    let r = null
    let hasil
    try {
      r = await api.rpc(method, params)
      hasil = hasilDari(r)
      if (r?.status === 'ditolak')
        toast({ tone: 'warn', title: 'Ditolak perangkat', desc: kapital(r.alasan || '') + '.' })
    } catch (e) {
      hasil = { tone: 'bad', teks: rpcErrorText(e) }
      toast({ tone: 'bad', title: 'Perintah tidak sampai', desc: rpcErrorText(e) })
    }
    tambahLog({
      id: Math.random().toString(36).slice(2),
      ts: Date.now(),
      method,
      params,
      durasi: Math.round(performance.now() - t0),
      ...hasil,
    })
    return r
  }

  async function keManual() {
    setUbahMode(true)
    try {
      await api.saveShared({ mode_otomatis: false })
      toast({ tone: 'ok', title: 'Mode manual dipilih', desc: 'Tunggu sampai perangkat menerapkannya.' })
      await onAfterAction()
    } catch (e) {
      toast({ tone: 'bad', title: 'Gagal mengubah mode', desc: e.message })
    } finally {
      setUbahMode(false)
    }
  }

  const otomatis = view.otomatis
  const terkunci = !view.online || otomatis || !view.modeSynced

  return (
    <main className="mx-auto grid max-w-[1280px] gap-4 px-4 pb-16 pt-6 sm:px-6 lg:grid-cols-12">
      <div className="flex flex-col gap-1 lg:col-span-12">
        <h1 className="flex items-center gap-2 font-display text-2xl font-semibold tracking-tight">
          <Wrench className="size-5 text-muted" aria-hidden /> Uji aktuator
        </h1>
        <p className="max-w-[70ch] text-[13px] text-muted">
          Gerakkan tiap servo dan nyalakan pompa satu per satu untuk memastikan rangkaian dan mekanik bekerja. Catat
          sudut yang pas (misalnya pintu tertutup/terbuka) untuk dimasukkan ke firmware, lalu kalibrasi takaran pakan.
        </p>
      </div>

      {!view.online ? (
        <p className="flex items-start gap-2 rounded-xl border border-bad/30 bg-bad-soft px-4 py-3 text-[13px] text-bad lg:col-span-12">
          <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          Perangkat offline. Perintah uji tidak akan sampai.
        </p>
      ) : otomatis ? (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-warn/40 bg-warn-soft px-4 py-3 text-[13px] text-warn lg:col-span-12">
          <Info className="size-4 shrink-0" aria-hidden />
          <span className="min-w-[14rem] flex-1">
            Uji aktuator hanya bisa di mode manual, supaya tidak bentrok dengan jadwal makan.
            {!view.modeSynced && ' Perangkat sedang menerapkan perubahan mode.'}
          </span>
          <Button size="sm" variant="outline" onClick={keManual} loading={ubahMode} disabled={!view.modeSynced}>
            Pindah ke mode manual
          </Button>
        </div>
      ) : !view.modeSynced ? (
        <p className="flex items-center gap-2 rounded-xl border border-line bg-surface-2 px-4 py-3 text-[13px] text-muted lg:col-span-12">
          <Spinner className="size-4 shrink-0" />
          Menunggu perangkat pindah ke mode manual…
        </p>
      ) : (
        <p className="flex items-center gap-2 rounded-xl border border-ok/30 bg-ok-soft px-4 py-3 text-[13px] text-ok lg:col-span-12">
          <CircleCheck className="size-4 shrink-0" aria-hidden />
          Perangkat online dan dalam mode manual, siap diuji. Kembalikan ke mode otomatis setelah selesai.
        </p>
      )}

      {SERVO.map((s) => (
        <div key={s.id} className="flex lg:col-span-4 [&>section]:flex-1">
          <ServoCard servo={s} kirim={kirim} terkunci={terkunci} />
        </div>
      ))}

      <KalibrasiCard
        api={api}
        view={view}
        kirim={kirim}
        terkunci={terkunci}
        onAfterAction={onAfterAction}
        className="lg:col-span-7"
      />
      <div className="flex lg:col-span-5 [&>section]:flex-1">
        <PompaCard kirim={kirim} terkunci={terkunci} />
      </div>
      <LogCard log={log} className="lg:col-span-12" />
    </main>
  )
}
