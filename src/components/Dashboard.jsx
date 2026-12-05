import { CloudOff, ShieldAlert } from 'lucide-react'
import { useCatfeed, useNow } from '../lib/hooks'
import { derive } from '../lib/derive'
import Header from './Header'
import ControlCard from './ControlCard'
import TodayCard from './TodayCard'
import LastFeedCard from './LastFeedCard'
import BoxCard from './BoxCard'
import AlarmCard from './AlarmCard'
import HistoryCard from './HistoryCard'
import SettingsCard from './SettingsCard'
import { Spinner } from './ui'

export default function Dashboard({ api, onLogout }) {
  const data = useCatfeed(api)
  const now = useNow(30_000)

  if (data.loading && !data.latest) {
    return (
      <div className="grid min-h-dvh place-items-center text-sm text-muted">
        <span className="flex items-center gap-2">
          <Spinner className="size-4" /> Memuat data perangkat…
        </span>
      </div>
    )
  }

  if (!data.latest) {
    return (
      <div className="grid min-h-dvh place-items-center px-4">
        <div className="flex max-w-sm flex-col items-center gap-3 text-center">
          <CloudOff className="size-8 text-muted" aria-hidden />
          <p className="font-medium">Data perangkat tidak bisa dimuat</p>
          <p className="text-[13px] text-muted">{data.error}</p>
          <div className="flex gap-2">
            <button className="text-sm font-medium text-accent" onClick={data.refresh}>
              Coba lagi
            </button>
            <span className="text-muted">·</span>
            <button className="text-sm font-medium text-muted" onClick={onLogout}>
              Keluar
            </button>
          </div>
        </div>
      </div>
    )
  }

  const view = derive(data, now)
  const props = { api, view, now, onAfterAction: data.refresh }

  return (
    <div className="min-h-dvh">
      <Header api={api} view={view} now={now} onLogout={onLogout} onRefresh={data.refresh} />
      <main className="mx-auto grid max-w-[1280px] gap-4 px-4 pb-16 pt-6 sm:px-6 lg:grid-cols-12">
        {api.user?.authority === 'TENANT_ADMIN' && (
          <p className="flex items-start gap-2 rounded-xl border border-warn/40 bg-warn-soft px-4 py-3 text-[13px] text-warn lg:col-span-12">
            <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            Kamu masuk sebagai tenant admin. Untuk pemakaian sehari-hari, pakai akun Customer supaya hak aksesnya
            terbatas pada perangkat ini saja.
          </p>
        )}
        {data.error && (
          <p className="flex items-start gap-2 rounded-xl border border-bad/30 bg-bad-soft px-4 py-3 text-[13px] text-bad lg:col-span-12">
            <CloudOff className="mt-0.5 size-4 shrink-0" aria-hidden />
            Gagal memperbarui data: {data.error} Data yang tampil mungkin bukan yang terbaru.
          </p>
        )}

        <ControlCard {...props} className="lg:col-span-4" />
        <TodayCard {...props} className="lg:col-span-4" />
        <LastFeedCard {...props} className="lg:col-span-4" />

        <BoxCard {...props} className="lg:col-span-8" />
        <AlarmCard {...props} className="lg:col-span-4" />

        <HistoryCard {...props} className="lg:col-span-8" />
        <SettingsCard {...props} className="lg:col-span-4" />
      </main>
    </div>
  )
}
