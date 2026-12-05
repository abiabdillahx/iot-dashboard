// Mengubah data mentah dari API menjadi status yang siap ditampilkan.

import { parseJadwal, startOfDay } from './format'

const toBool = (v) => (typeof v === 'boolean' ? v : v === 'true' ? true : v === 'false' ? false : undefined)

/**
 * Status tiap jadwal hari ini.
 * sudah / gagal  : ada laporan dari jadwal itu (dalam 30 menit setelah jam jadwal)
 * nanti          : belum waktunya
 * menunggu       : jam jadwal sudah lewat, laporan belum masuk (maks. 30 menit)
 * terlewat       : sudah lewat tapi tidak ada laporan (perangkat mati / offline lama)
 * nonaktif       : mode manual, jadwal tidak berjalan
 */
export function todaySlots(jadwal, todayEvents, now, otomatis) {
  const s0 = startOfDay(now)
  return jadwal.map((m) => {
    const t = s0 + m * 60e3
    const ev = todayEvents.find(
      (e) => (e.sumber === 'jadwal' || e.sumber === 'failsafe') && e.ts >= t - 60e3 && e.ts < t + 30 * 60e3,
    )
    let status
    if (ev) status = ev.status_makan === 'sukses' ? 'sudah' : 'gagal'
    else if (!otomatis) status = 'nonaktif'
    else status = now < t ? 'nanti' : now < t + 30 * 60e3 ? 'menunggu' : 'terlewat'
    return { menit: m, ts: t, status, event: ev }
  })
}

export function derive(data, now) {
  const latest = data.latest || {}
  const shared = data.shared || {}
  const client = data.client || {}
  const server = data.server || {}
  const events = data.events || []

  const lastTs = Math.max(0, ...Object.values(latest).map((v) => v?.ts || 0))
  const lastActivity = Number(server.lastActivityTime) || lastTs || null
  const active = toBool(server.active)
  const online = active !== undefined ? active : lastTs > 0 && now - lastTs < 30 * 60e3

  const sharedMode = toBool(shared.mode_otomatis)
  const otomatis = sharedMode !== undefined ? sharedMode : latest.mode_aktif?.value === 'otomatis'
  const deviceMode = toBool(client.mode_otomatis_perangkat)

  const jadwal = parseJadwal(shared.jadwal ?? client.jadwal_perangkat ?? [7, 14, 19])
  const porsi = Number(shared.porsi_g ?? client.porsi_g_perangkat ?? 30)

  const s0 = startOfDay(now)
  const todayEvents = events.filter((e) => e.ts >= s0)

  return {
    latest,
    shared,
    client,
    events,
    todayEvents,
    online,
    lastActivity,
    otomatis,
    modeSynced: deviceMode === undefined || deviceMode === otomatis,
    jadwal,
    porsi,
    slots: todaySlots(jadwal, todayEvents, now, otomatis),
    alarms: data.alarms || [],
    box24: data.box24 || [],
  }
}
