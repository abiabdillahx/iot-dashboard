// Mode demo: meniru ThingsBoard + firmware di memori, tanpa server.
// Bentuk data dan aturan penolakan perintah sama dengan perangkat asli.

import { LOADCELL, MAX_PEMBERIAN_HARIAN } from './config'
import { hhmm, parseJadwal, startOfDay } from '../lib/format'

const MIN = 60e3
const H = 60 * MIN
const D = 24 * H

const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const rnd = (a, b) => a + Math.random() * (b - a)
const r1 = (x) => Math.round(x * 10) / 10
const LAJU = 10.6 // g/detik, hasil "kalibrasi" demo

/** Porsi + sisa sesuai varian: normal = perkiraan dari waktu, testing = hasil timbang load cell. */
function hasilMakan(target, laju, gagal = false) {
  const durasi = Math.round((target / laju) * 1000)
  if (gagal) return { porsi_g: LOADCELL ? 8.4 : 0, durasi_buka_ms: durasi, ...(LOADCELL ? { sisa_g: r1(rnd(1, 6)) } : {}) }
  if (!LOADCELL) return { porsi_g: r1(laju * (durasi / 1000)), durasi_buka_ms: durasi }
  return {
    porsi_g: r1(target * rnd(0.9, 1.08)),
    durasi_buka_ms: durasi,
    sisa_g: r1(Math.random() < 0.2 ? rnd(10, 17) : rnd(1.5, 9)),
  }
}

function boxAt(ts) {
  const d = new Date(ts)
  const h = d.getHours() + d.getMinutes() / 60
  const day = Math.floor(ts / D)
  const wave = Math.sin(((h - 9) / 24) * 2 * Math.PI)
  return {
    temp: r1(27.2 + 2.6 * wave + Math.sin(day * 1.7) * 0.6),
    rh: r1(62 - 7 * wave + Math.cos(day * 1.3) * 3),
  }
}

function seedEvents(now) {
  const events = []
  for (let d = 13; d >= 0; d--) {
    const s0 = startOfDay(now - d * D)
    for (const m of [7 * 60, 14 * 60, 19 * 60]) {
      const ts = s0 + m * MIN + Math.floor(rnd(5, 40)) * 1000
      if (ts > now) continue
      const gagal = d === 5 && m === 19 * 60
      events.push({
        ts,
        status_makan: gagal ? 'gagal' : 'sukses',
        target_porsi_g: 30,
        ...hasilMakan(30, LAJU, gagal),
        sumber: 'jadwal',
        air_status: 'penuh',
        mode_aktif: 'otomatis',
      })
    }
  }
  return events.sort((a, b) => b.ts - a.ts)
}

export function createDemoClient() {
  const st = {
    shared: { mode_otomatis: true, jadwal: ['07:00', '14:00', '19:00'], porsi_g: 30, laju_g_per_s: LAJU },
    device: { mode: true, jadwal: '[07:00,14:00,19:00]', porsi: 30, laju: LAJU },
    events: seedEvents(Date.now()),
    cmd: null,
    air: { ts: Date.now() - 2 * H, value: 'penuh' },
    busyUntil: 0,
  }

  function applyToDevice(values) {
    setTimeout(() => {
      if ('mode_otomatis' in values) st.device.mode = Boolean(values.mode_otomatis)
      if ('jadwal' in values) st.device.jadwal = '[' + parseJadwal(values.jadwal).map(hhmm).join(',') + ']'
      if ('porsi_g' in values) st.device.porsi = Number(values.porsi_g)
      if ('laju_g_per_s' in values) st.device.laju = Number(values.laju_g_per_s)
    }, 1500)
  }

  // RPC uji aktuator, aturannya sama dengan simulator/firmware
  const uji = { servo: { flap: 0, tilt: 0 }, pompaSampai: 0 }
  function ujiRpc(method, p) {
    const now = Date.now()
    const sibuk = now < st.busyUntil || now < uji.pompaSampai
    if (st.device.mode) return { status: 'ditolak', alasan: 'mode otomatis aktif' }
    if (sibuk) return { status: 'ditolak', alasan: 'perangkat sedang bekerja' }
    if (method === 'ujiServo') {
      const sudut = Number(p?.sudut)
      if (!(p?.servo in uji.servo) || !Number.isInteger(sudut) || sudut < 0 || sudut > 180) {
        return { status: 'ditolak', alasan: 'parameter tidak valid' }
      }
      uji.servo[p.servo] = sudut
      return { status: 'diterima', servo: p.servo, sudut }
    }
    if (method === 'ujiTakaran') {
      const ms = Number(p?.ms)
      if (!Number.isInteger(ms) || ms < 200 || ms > 10000) return { status: 'ditolak', alasan: 'parameter tidak valid' }
      st.busyUntil = now + ms
      return { status: 'diterima', ms }
    }
    if (method === 'ujiPompa') {
      const ms = Number(p?.ms)
      if (!Number.isInteger(ms) || ms < 100 || ms > 5000) return { status: 'ditolak', alasan: 'parameter tidak valid' }
      uji.pompaSampai = now + ms
      return { status: 'diterima', ms }
    }
    return { error: 'metode tidak dikenal' }
  }

  return {
    mode: 'demo',
    device: { id: 'demo', name: 'Catfeed demo' },
    user: { name: 'Pemilik (demo)', authority: 'CUSTOMER_USER' },

    async latest(keys) {
      await wait(120)
      const now = Date.now()
      const box = boxAt(now)
      const e = st.events[0]
      const all = {
        temp_box: { ts: now - 70e3, value: r1(box.temp + rnd(-0.2, 0.2)) },
        rh_box: { ts: now - 70e3, value: r1(box.rh + rnd(-0.6, 0.6)) },
        mode_aktif: { ts: now - 5 * MIN, value: st.device.mode ? 'otomatis' : 'manual' },
        air_status: st.air,
      }
      if (e) {
        for (const k of ['status_makan', 'porsi_g', 'target_porsi_g', 'durasi_buka_ms', 'sisa_g', 'sumber']) {
          all[k] = { ts: e.ts, value: e[k] }
        }
      }
      if (st.cmd) {
        all.perintah_terakhir = { ts: st.cmd.ts, value: st.cmd.perintah }
        all.status_perintah = { ts: st.cmd.ts, value: st.cmd.status }
        if (st.cmd.alasan) all.alasan_perintah = { ts: st.cmd.ts, value: st.cmd.alasan }
      }
      const out = {}
      for (const k of keys) if (all[k]) out[k] = all[k]
      return out
    },

    async series(keys, startTs, endTs, { limit = 100 } = {}) {
      await wait(180)
      const out = {}
      if (keys.includes('temp_box') || keys.includes('rh_box')) {
        const pts = []
        for (let t = Math.ceil(startTs / H) * H; t <= endTs; t += H) pts.push({ ts: t, ...boxAt(t) })
        pts.reverse()
        if (keys.includes('temp_box')) out.temp_box = pts.map((p) => ({ ts: p.ts, value: p.temp }))
        if (keys.includes('rh_box')) out.rh_box = pts.map((p) => ({ ts: p.ts, value: p.rh }))
      }
      const ev = st.events.filter((e) => e.ts >= startTs && e.ts <= endTs).slice(0, limit)
      for (const k of keys) {
        if (k === 'temp_box' || k === 'rh_box') continue
        out[k] = ev.filter((e) => e[k] != null).map((e) => ({ ts: e.ts, value: e[k] }))
      }
      return out
    },

    async attributes(scope, keys) {
      await wait(100)
      const all =
        scope === 'SHARED_SCOPE'
          ? { ...st.shared }
          : scope === 'CLIENT_SCOPE'
            ? {
                mode_otomatis_perangkat: st.device.mode,
                jadwal_perangkat: st.device.jadwal,
                porsi_g_perangkat: st.device.porsi,
                laju_g_per_s_perangkat: st.device.laju,
                firmware: 'catfeed-0.2',
              }
            : { active: true, lastActivityTime: Date.now() - 20e3 }
      const out = {}
      for (const k of keys) if (k in all) out[k] = all[k]
      return out
    },

    async saveShared(values) {
      await wait(350)
      Object.assign(st.shared, values)
      applyToDevice(values)
    },

    async rpc(method, params = {}) {
      await wait(600)
      if (method.startsWith('uji')) return ujiRpc(method, params)
      if (method !== 'kasihMakan' && method !== 'kasihMinum') return { error: 'metode tidak dikenal' }
      const now = Date.now()
      let alasan = null
      if (st.device.mode) alasan = 'mode otomatis aktif'
      else if (now < st.busyUntil || now < uji.pompaSampai) alasan = 'perangkat sedang bekerja'
      else if (method === 'kasihMakan') {
        const hariIni = st.events.filter((e) => e.ts >= startOfDay(now)).length
        if (hariIni >= MAX_PEMBERIAN_HARIAN) alasan = 'batas pemberian harian tercapai'
        else if (st.events[0] && now - st.events[0].ts < H) alasan = 'jeda minimum belum lewat'
      }
      st.cmd = { ts: now, perintah: method, status: alasan ? 'ditolak' : 'diterima', alasan }
      if (alasan) return { status: 'ditolak', alasan }

      st.busyUntil = now + 6000
      setTimeout(() => {
        const t = Date.now()
        if (method === 'kasihMakan') {
          st.events.unshift({
            ts: t,
            status_makan: 'sukses',
            target_porsi_g: st.device.porsi,
            ...hasilMakan(st.device.porsi, st.device.laju),
            sumber: 'manual',
            air_status: 'tidak_diganti',
            mode_aktif: 'manual',
          })
        } else {
          st.air = { ts: t, value: 'penuh' }
        }
      }, 6000)
      return { status: 'diterima' }
    },

    async alarms() {
      await wait(100)
      const { rh } = boxAt(Date.now())
      return rh > 68
        ? [{ id: 'demo-lembap', type: 'Box pakan lembap', severity: 'MINOR', createdTime: Date.now() - 42 * MIN }]
        : []
    },
  }
}
