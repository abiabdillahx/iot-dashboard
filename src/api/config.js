const env = import.meta.env

const useProxy = env.DEV && env.VITE_TB_PROXY === 'true'

export const TB_URL_CONFIGURED = (env.VITE_TB_URL || '').replace(/\/$/, '')

export const TB_BASE = useProxy ? '' : TB_URL_CONFIGURED

export const LOADCELL = env.VITE_LOADCELL === 'true'

export const TB_DEVICE_ID = env.VITE_TB_DEVICE_ID || ''
export const TB_DEVICE_NAME = env.VITE_TB_DEVICE_NAME || ''

// Semua batas di bawah harus sama dengan firmware.
export const MAX_PEMBERIAN_HARIAN = 6
export const MAX_JADWAL = 6
export const PORSI_MIN = 5
export const PORSI_MAX = 200

export const LAJU_MIN = 0.5
export const LAJU_MAX = 100
export const TAKARAN_MS_MIN = 200
export const TAKARAN_MS_MAX = 10000

export const WL_KOSONG = 250
export const WL_PENUH = 1100
