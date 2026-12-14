import { useCallback, useEffect, useRef, useState } from 'react'
import { groupEvents } from './format'
import { LOADCELL } from '../api/config'

const H = 3600e3
const D = 24 * H

export const LATEST_KEYS = [
  'temp_box',
  'rh_box',
  'status_makan',
  'porsi_g',
  'target_porsi_g',
  'durasi_buka_ms',
  ...(LOADCELL ? ['sisa_g'] : []),
  'air_status',
  'air_level',
  'pompa_terkunci',
  'mode_aktif',
  'sumber',
  'perintah_terakhir',
  'status_perintah',
  'alasan_perintah',
]

export const EVENT_KEYS = [
  'status_makan',
  'porsi_g',
  'target_porsi_g',
  'durasi_buka_ms',
  ...(LOADCELL ? ['sisa_g'] : []),
  'sumber',
  'air_status',
  'mode_aktif',
]

function toChart(series) {
  const rows = new Map()
  for (const [key, arr] of Object.entries(series || {})) {
    for (const p of arr || []) {
      if (!rows.has(p.ts)) rows.set(p.ts, { ts: p.ts })
      rows.get(p.ts)[key === 'temp_box' ? 'temp' : 'rh'] = Number(p.value)
    }
  }
  return [...rows.values()].sort((a, b) => a.ts - b.ts)
}

/**
 * Mengambil data perangkat secara berkala.
 * Cepat (10 detik): nilai terkini, atribut, alarm.
 * Lambat (60 detik): grafik 24 jam dan riwayat 30 hari.
 */
export function useCatfeed(api) {
  const [data, setData] = useState({ loading: true, error: null })
  const alive = useRef(true)

  const loadFast = useCallback(async () => {
    try {
      const [latest, shared, client, server, alarms] = await Promise.all([
        api.latest(LATEST_KEYS),
        api.attributes('SHARED_SCOPE', ['mode_otomatis', 'jadwal', 'porsi_g', 'laju_g_per_s']),
        api
          .attributes('CLIENT_SCOPE', ['mode_otomatis_perangkat', 'jadwal_perangkat', 'porsi_g_perangkat', 'laju_g_per_s_perangkat', 'firmware'])
          .catch(() => ({})),
        api.attributes('SERVER_SCOPE', ['active', 'lastActivityTime']).catch(() => ({})),
        api.alarms().catch(() => null),
      ])
      if (!alive.current) return
      setData((d) => ({
        ...d,
        latest,
        shared,
        client,
        server,
        alarms: alarms ?? d.alarms ?? [],
        error: null,
        loading: false,
      }))
    } catch (e) {
      if (alive.current) setData((d) => ({ ...d, error: e.message, loading: false }))
    }
  }, [api])

  const loadSlow = useCallback(async () => {
    const now = Date.now()
    try {
      const [box, ev] = await Promise.all([
        api.series(['temp_box', 'rh_box'], now - D, now, { agg: 'AVG', interval: H, limit: 100 }),
        api.series(EVENT_KEYS, now - 30 * D, now, { limit: 500 }),
      ])
      if (!alive.current) return
      setData((d) => ({ ...d, box24: toChart(box), events: groupEvents(ev) }))
    } catch (e) {
      if (alive.current) setData((d) => ({ ...d, error: e.message }))
    }
  }, [api])

  useEffect(() => {
    alive.current = true
    loadFast()
    loadSlow()
    const a = setInterval(loadFast, 10_000)
    const b = setInterval(loadSlow, 60_000)
    return () => {
      alive.current = false
      clearInterval(a)
      clearInterval(b)
    }
  }, [loadFast, loadSlow])

  const refresh = useCallback(() => Promise.all([loadFast(), loadSlow()]), [loadFast, loadSlow])
  return { ...data, refresh }
}

/** Jam yang berdetak, supaya teks "x menit lalu" ikut berubah. */
export function useNow(ms = 30_000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(t)
  }, [ms])
  return now
}

/** Warna tema dari CSS variable, untuk grafik (Recharts butuh nilai warna langsung). */
export function useThemeColors() {
  const read = () => {
    const cs = getComputedStyle(document.documentElement)
    const g = (n) => cs.getPropertyValue(n).trim()
    return {
      accent: g('--accent'),
      kraft: g('--kraft'),
      muted: g('--muted'),
      line: g('--line'),
      warn: g('--warn'),
      bad: g('--bad'),
      ok: g('--ok'),
    }
  }
  const [c, setC] = useState(read)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const f = () => setC(read())
    mq.addEventListener('change', f)
    return () => mq.removeEventListener('change', f)
  }, [])
  return c
}
