import { useState } from 'react'
import { Plus, Settings2, Trash2 } from 'lucide-react'
import { MAX_JADWAL, PORSI_MAX, PORSI_MIN } from '../api/config'
import { angka, hhmm, parseJadwal } from '../lib/format'
import { useToast } from './Toast'
import { Badge, Button, Card, Spinner, inputClass } from './ui'

export default function SettingsCard({ api, view, onAfterAction, className }) {
  const toast = useToast()
  const [form, setForm] = useState(null) // null = belum diedit, tampilkan nilai dari server
  const [saving, setSaving] = useState(false)

  const serverTimes = view.jadwal.map(hhmm)
  const times = form?.times ?? serverTimes
  const porsi = form?.porsi ?? String(view.porsi)

  const edit = (patch) => setForm({ times, porsi, ...patch })

  const porsiNum = Number(porsi)
  const unik = new Set(times).size === times.length
  const errors = []
  if (times.length === 0) errors.push('Minimal satu jadwal.')
  if (times.some((t) => !t)) errors.push('Ada jam yang kosong.')
  if (!unik) errors.push('Ada jam yang sama.')
  if (!Number.isInteger(porsiNum) || porsiNum < PORSI_MIN || porsiNum > PORSI_MAX)
    errors.push(`Porsi harus bilangan bulat ${PORSI_MIN} sampai ${PORSI_MAX} g.`)

  // Apakah perangkat sudah memakai nilai terbaru dari server?
  const devJ = view.client.jadwal_perangkat
  const devP = view.client.porsi_g_perangkat
  const synced =
    devJ === undefined ||
    (parseJadwal(devJ).map(hhmm).join(',') === serverTimes.join(',') && Number(devP) === view.porsi)

  async function save() {
    if (errors.length) return
    setSaving(true)
    try {
      const jadwal = [...times].sort()
      await api.saveShared({ jadwal, porsi_g: porsiNum })
      toast({ tone: 'ok', title: 'Pengaturan disimpan', desc: 'Perangkat menerapkannya begitu menerima pembaruan.' })
      setForm(null)
      await onAfterAction()
    } catch (e) {
      toast({ tone: 'bad', title: 'Gagal menyimpan', desc: e.message })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card
      title="Pengaturan jadwal"
      icon={Settings2}
      className={className}
      action={
        devJ === undefined ? null : synced ? (
          <Badge tone="ok">Tersinkron</Badge>
        ) : (
          <Badge tone="warn">
            <Spinner className="size-3" /> Menunggu perangkat
          </Badge>
        )
      }
    >
      <div className="flex flex-col gap-2">
        <p className="text-[13px] font-medium">Jam makan</p>
        {times.map((t, i) => (
          <div key={i} className="flex gap-2">
            <input
              type="time"
              className={inputClass}
              value={t}
              aria-label={`Jadwal ${i + 1}`}
              onChange={(e) => edit({ times: times.map((x, j) => (j === i ? e.target.value : x)) })}
            />
            <Button
              variant="outline"
              className="w-10 shrink-0 px-0"
              aria-label={`Hapus jadwal ${i + 1}`}
              disabled={times.length <= 1}
              onClick={() => edit({ times: times.filter((_, j) => j !== i) })}
            >
              <Trash2 className="size-4" aria-hidden />
            </Button>
          </div>
        ))}
        {times.length < MAX_JADWAL && (
          <Button
            variant="ghost"
            size="sm"
            icon={Plus}
            className="self-start"
            onClick={() => edit({ times: [...times, ''] })}
          >
            Tambah jam
          </Button>
        )}
      </div>

      <label className="flex flex-col gap-2 text-[13px] font-medium">
        Porsi per pemberian (gram)
        <input
          type="number"
          inputMode="numeric"
          min={PORSI_MIN}
          max={PORSI_MAX}
          className={inputClass}
          value={porsi}
          onChange={(e) => edit({ porsi: e.target.value })}
        />
      </label>

      <p className="-mt-1 text-xs text-muted">
        {view.laju && Number.isInteger(porsiNum) && porsiNum > 0
          ? `Takaran ${angka(view.laju)} g/dtk, jadi pintu dibuka ± ${angka(porsiNum / view.laju)} detik per pemberian.`
          : 'Takaran belum dikalibrasi. Kalibrasi dulu di halaman Uji aktuator supaya porsinya pas.'}
      </p>

      {form && errors.length > 0 && (
        <ul className="text-[13px] text-bad" role="alert">
          {errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}

      <div className="mt-auto flex gap-2">
        <Button className="flex-1" onClick={save} loading={saving} disabled={!form || errors.length > 0}>
          Simpan
        </Button>
        {form && (
          <Button variant="outline" onClick={() => setForm(null)} disabled={saving}>
            Batal
          </Button>
        )}
      </div>
    </Card>
  )
}
