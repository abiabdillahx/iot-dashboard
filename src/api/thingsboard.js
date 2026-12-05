// Klien REST ThingsBoard.
// Semua fungsi mengembalikan nilai yang sudah di-parse (angka/boolean, bukan string).

import { TB_BASE, TB_URL_CONFIGURED, TB_DEVICE_ID, TB_DEVICE_NAME } from './config'
import { parseValue } from '../lib/format'

const SESSION_KEY = 'catfeed.session'

export class TbError extends Error {
  constructor(message, status) {
    super(message)
    this.status = status
  }
}

async function rawRequest(path, { token, method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' }
  if (token) headers['X-Authorization'] = 'Bearer ' + token
  let res
  try {
    res = await fetch(TB_BASE + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new TbError(
      'Tidak bisa menghubungi server ThingsBoard. Cek alamat server, koneksi internet, atau pengaturan CORS.',
      0,
    )
  }
  const text = await res.text()
  let data = null
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = text
    }
  }
  if (!res.ok) {
    const msg = (data && typeof data === 'object' && data.message) || `Permintaan gagal (${res.status})`
    throw new TbError(msg, res.status)
  }
  return data
}

// ---------- Sesi ----------

export function loadSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function clearSession() {
  sessionStorage.removeItem(SESSION_KEY)
}

async function pickDevice(token, user) {
  if (TB_DEVICE_ID) {
    const d = await rawRequest(`/api/device/${TB_DEVICE_ID}`, { token })
    return { id: d.id.id, name: d.label || d.name }
  }
  const path =
    user.authority === 'CUSTOMER_USER'
      ? `/api/customer/${user.customerId.id}/devices?pageSize=50&page=0`
      : `/api/tenant/devices?pageSize=50&page=0`
  const page = await rawRequest(path, { token })
  const list = page?.data || []
  const found = (TB_DEVICE_NAME && list.find((d) => d.name === TB_DEVICE_NAME)) || list[0]
  if (!found) {
    throw new TbError(
      TB_DEVICE_NAME
        ? `Perangkat "${TB_DEVICE_NAME}" tidak ditemukan di akun ini.`
        : 'Akun ini belum punya perangkat. Assign perangkat ke Customer dulu di ThingsBoard.',
      404,
    )
  }
  return { id: found.id.id, name: found.label || found.name }
}

/** Login dengan akun ThingsBoard. Sesi disimpan di sessionStorage (hilang saat tab ditutup). */
export async function tbLogin(username, password) {
  if (!TB_URL_CONFIGURED) throw new TbError('VITE_TB_URL belum diisi di file .env', 0)
  let auth
  try {
    auth = await rawRequest('/api/auth/login', { method: 'POST', body: { username, password } })
  } catch (e) {
    if (e.status === 401) throw new TbError('Email atau password salah.', 401)
    throw e
  }
  const me = await rawRequest('/api/auth/user', { token: auth.token })
  const device = await pickDevice(auth.token, me)
  const session = {
    token: auth.token,
    user: {
      name: [me.firstName, me.lastName].filter(Boolean).join(' ') || me.email,
      email: me.email,
      authority: me.authority,
    },
    device,
  }
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(session))
  return session
}

// ---------- Klien per perangkat ----------

function latestFromTs(obj) {
  const out = {}
  for (const [k, arr] of Object.entries(obj || {})) {
    if (Array.isArray(arr) && arr.length) out[k] = { ts: arr[0].ts, value: parseValue(arr[0].value) }
  }
  return out
}

function seriesFromTs(obj) {
  const out = {}
  for (const [k, arr] of Object.entries(obj || {})) {
    out[k] = (arr || []).map((p) => ({ ts: p.ts, value: parseValue(p.value) }))
  }
  return out
}

export function createTbClient(session, onUnauthorized) {
  const token = session.token
  const deviceId = session.device.id
  const dev = `/api/plugins/telemetry/DEVICE/${deviceId}`

  async function req(path, opts = {}) {
    try {
      return await rawRequest(path, { ...opts, token })
    } catch (e) {
      if (e.status === 401) {
        onUnauthorized?.()
        throw new TbError('Sesi berakhir, silakan masuk lagi.', 401)
      }
      throw e
    }
  }

  return {
    mode: 'tb',
    device: session.device,
    user: session.user,

    async latest(keys) {
      return latestFromTs(await req(`${dev}/values/timeseries?keys=${keys.join(',')}`))
    },

    async series(keys, startTs, endTs, { agg = 'NONE', interval, limit = 100 } = {}) {
      const q = new URLSearchParams({
        keys: keys.join(','),
        startTs: String(Math.floor(startTs)),
        endTs: String(Math.floor(endTs)),
        limit: String(limit),
        agg,
        orderBy: 'DESC',
      })
      if (interval) q.set('interval', String(interval))
      return seriesFromTs(await req(`${dev}/values/timeseries?${q}`))
    },

    async attributes(scope, keys) {
      const list = await req(`${dev}/values/attributes/${scope}?keys=${keys.join(',')}`)
      const out = {}
      for (const a of list || []) out[a.key] = a.value
      return out
    },

    async saveShared(values) {
      await req(`${dev}/SHARED_SCOPE`, { method: 'POST', body: values })
    },

    // Non-persistent: kalau perangkat offline, perintah gagal sekarang,
    // bukan disimpan lalu dijalankan berjam-jam kemudian (PRD 3.6).
    async rpc(method, params = {}) {
      return req(`/api/rpc/twoway/${deviceId}`, {
        method: 'POST',
        body: { method, params, timeout: 5000, persistent: false },
      })
    },

    async alarms() {
      const page = await req(
        `/api/alarm/DEVICE/${deviceId}?searchStatus=ACTIVE&pageSize=20&page=0&sortProperty=createdTime&sortOrder=DESC`,
      )
      return (page?.data || []).map((a) => ({
        id: a.id?.id || `${a.type}-${a.createdTime}`,
        type: a.type,
        severity: a.severity,
        createdTime: a.createdTime,
      }))
    },
  }
}
