const env = import.meta.env

const useProxy = env.DEV && env.VITE_TB_PROXY === 'true'

/** Alamat server yang diisi di .env (dipakai untuk ditampilkan dan untuk cek "sudah diisi?"). */
export const TB_URL_CONFIGURED = (env.VITE_TB_URL || '').replace(/\/$/, '')

/** Prefix yang dipakai fetch. Kosong saat lewat proxy Vite. */
export const TB_BASE = useProxy ? '' : TB_URL_CONFIGURED

/**
 * Varian alat. false (normal) = takaran waktu saja.
 * true (testing) = takaran waktu + load cell menimbang porsi keluar dan sisa makanan.
 */
export const LOADCELL = env.VITE_LOADCELL === 'true'

export const TB_DEVICE_ID = env.VITE_TB_DEVICE_ID || ''
export const TB_DEVICE_NAME = env.VITE_TB_DEVICE_NAME || ''

/** Batas dari firmware dan PRD. */
export const MAX_PEMBERIAN_HARIAN = 6
export const MAX_JADWAL = 6
export const PORSI_MIN = 5
export const PORSI_MAX = 200

/** Takaran waktu (tanpa load cell): porsi = laju (g/detik) × lama pintu dibuka. */
export const LAJU_MIN = 0.5
export const LAJU_MAX = 100
export const TAKARAN_MS_MIN = 200
export const TAKARAN_MS_MAX = 10000

/** Water level sensor (nilai ADC mentah 0..4095), sama dengan WL_KOSONG / WL_PENUH di firmware. */
export const WL_KOSONG = 200
export const WL_PENUH = 1100
