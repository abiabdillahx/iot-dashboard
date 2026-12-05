const env = import.meta.env

const useProxy = env.DEV && env.VITE_TB_PROXY === 'true'

/** Alamat server yang diisi di .env (dipakai untuk ditampilkan dan untuk cek "sudah diisi?"). */
export const TB_URL_CONFIGURED = (env.VITE_TB_URL || '').replace(/\/$/, '')

/** Prefix yang dipakai fetch. Kosong saat lewat proxy Vite. */
export const TB_BASE = useProxy ? '' : TB_URL_CONFIGURED

export const TB_DEVICE_ID = env.VITE_TB_DEVICE_ID || ''
export const TB_DEVICE_NAME = env.VITE_TB_DEVICE_NAME || ''

/** Batas dari firmware dan PRD. */
export const MAX_PEMBERIAN_HARIAN = 6
export const MAX_JADWAL = 6
export const PORSI_MIN = 5
export const PORSI_MAX = 200
