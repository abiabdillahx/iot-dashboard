// Format waktu, angka, jadwal, dan ekspor CSV.
import { LOADCELL } from '../api/config'

export function parseValue(v) {
  if (typeof v !== 'string') return v
  if (v === 'true') return true
  if (v === 'false') return false
  const n = Number(v)
  if (v.trim() !== '' && Number.isFinite(n)) return n
  return v
}

export function startOfDay(ts) {
  const d = new Date(ts)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

const pad = (n) => String(n).padStart(2, '0')

/** Menit sejak tengah malam -> "07:00" (format atribut). */
export const hhmm = (m) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`

/** Menit sejak tengah malam -> "07.00" (format tampilan). */
export const jamLabel = (m) => `${pad(Math.floor(m / 60))}.${pad(m % 60)}`

export function jam(ts) {
  const d = new Date(ts)
  return `${pad(d.getHours())}.${pad(d.getMinutes())}`
}

const fmtTanggal = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' })
export const tanggal = (ts) => fmtTanggal.format(ts)

export function waktuLengkap(ts, now = Date.now()) {
  const s0 = startOfDay(now)
  if (ts >= s0) return `Hari ini ${jam(ts)}`
  if (ts >= s0 - 864e5) return `Kemarin ${jam(ts)}`
  return `${tanggal(ts)} ${jam(ts)}`
}

export function relatif(ts, now = Date.now()) {
  if (!ts) return '–'
  const s = Math.max(0, Math.round((now - ts) / 1000))
  if (s < 60) return 'baru saja'
  const m = Math.round(s / 60)
  if (m < 60) return `${m} menit lalu`
  const h = Math.round(m / 60)
  if (h < 24) return `${h} jam lalu`
  return `${Math.round(h / 24)} hari lalu`
}

const fmtNum = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 })
export const angka = (v) => (v == null || Number.isNaN(Number(v)) ? '–' : fmtNum.format(Number(v)))
export const gram = (v) => (v == null ? '–' : `${angka(v)} g`)
/** Gram hasil perkiraan takaran waktu (bukan hasil timbang). */
export const kiraGram = (v) => (v == null ? '–' : `± ${angka(v)} g`)
/** Porsi: hasil timbang (varian load cell) atau perkiraan dari takaran waktu (varian normal). */
export const porsiTeks = (v) => (LOADCELL ? gram(v) : kiraGram(v))
export const detik = (ms) => (ms == null || Number.isNaN(Number(ms)) ? '–' : `${angka(Number(ms) / 1000)} dtk`)

/** Pesan untuk RPC yang gagal sampai ke perangkat. */
export function rpcErrorText(e) {
  if (e.status === 408 || e.status === 504) return 'Perangkat tidak menjawab dalam 5 detik. Kemungkinan sedang offline.'
  if (e.status === 409) return 'Perangkat sedang offline.'
  return e.message
}

export const kapital = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s)

export const SUMBER_LABEL = { jadwal: 'Jadwal', manual: 'Manual', failsafe: 'Failsafe' }

export const AIR_LABEL = {
  penuh: 'Air diganti',
  penuh_tanpa_kuras: 'Air ditambah',
  gagal_isi: 'Air gagal diisi',
  tidak_diganti: 'Air tidak diganti',
}

/**
 * Terima format jadwal apa pun yang juga diterima firmware:
 * [7,14,19], ["07:00","14:00"], "[7,14,19]", atau "[07:00,14:00]".
 * Hasil: menit sejak tengah malam, urut, tanpa duplikat.
 */
export function parseJadwal(v) {
  if (v == null) return []
  let arr = v
  if (typeof v === 'string') {
    try {
      arr = JSON.parse(v)
    } catch {
      arr = v.replace(/[[\]"\s]/g, '').split(',')
    }
  }
  if (!Array.isArray(arr)) return []
  const out = []
  for (const e of arr) {
    if (typeof e === 'number') {
      if (e >= 0 && e < 24) out.push(Math.round(e * 60))
    } else if (typeof e === 'string') {
      const m = e.trim().match(/^(\d{1,2})(?:[:.](\d{2}))?$/)
      if (m) {
        const h = Number(m[1])
        const mi = Number(m[2] || 0)
        if (h < 24 && mi < 60) out.push(h * 60 + mi)
      }
    }
  }
  return [...new Set(out)].sort((a, b) => a - b)
}

/** Gabungkan deret telemetri per key menjadi baris event per timestamp. */
export function groupEvents(series) {
  const rows = new Map()
  for (const [key, arr] of Object.entries(series || {})) {
    for (const p of arr || []) {
      if (!rows.has(p.ts)) rows.set(p.ts, { ts: p.ts })
      rows.get(p.ts)[key] = p.value
    }
  }
  return [...rows.values()].filter((r) => r.status_makan != null).sort((a, b) => b.ts - a.ts)
}

export function toCSV(events) {
  const cols = ['status_makan', 'porsi_g', 'target_porsi_g', 'durasi_buka_ms', ...(LOADCELL ? ['sisa_g'] : []), 'sumber', 'air_status', 'mode_aktif']
  const esc = (v) => {
    const s = v == null ? '' : String(v)
    return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const lines = [['waktu', ...cols].join(',')]
  for (const e of events) {
    lines.push([new Date(e.ts).toISOString(), ...cols.map((c) => esc(e[c]))].join(','))
  }
  return lines.join('\n')
}

export function downloadText(filename, text, type = 'text/csv;charset=utf-8') {
  const blob = new Blob(['﻿' + text], { type })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
