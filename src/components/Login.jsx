import { useState } from 'react'
import { Cat, Play } from 'lucide-react'
import { tbLogin } from '../api/thingsboard'
import { TB_URL_CONFIGURED } from '../api/config'
import { Button, inputClass } from './ui'

export default function Login({ onLogin, onDemo }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function submit(e) {
    e.preventDefault()
    if (!email || !password) {
      setError('Isi email dan password dulu.')
      return
    }
    setLoading(true)
    setError('')
    try {
      onLogin(await tbLogin(email.trim(), password))
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const host = TB_URL_CONFIGURED ? TB_URL_CONFIGURED.replace(/^https?:\/\//, '') : null

  return (
    <main className="grid min-h-dvh place-items-center px-4 py-10">
      <div className="w-full max-w-[400px]">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <span className="grid size-14 place-items-center rounded-2xl bg-accent text-on-accent">
            <Cat className="size-7" aria-hidden />
          </span>
          <div>
            <h1 className="font-display text-[28px] font-bold tracking-tight">Catfeed</h1>
            <p className="mt-1 text-sm text-muted">Pantau dan beri makan kucing dari mana saja.</p>
          </div>
        </div>

        <form
          onSubmit={submit}
          noValidate
          className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
        >
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Email
            <input
              type="email"
              autoComplete="username"
              className={inputClass}
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                setError('')
              }}
              disabled={!host}
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Password
            <input
              type="password"
              autoComplete="current-password"
              className={inputClass}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value)
                setError('')
              }}
              disabled={!host}
            />
          </label>
          {error && (
            <p className="rounded-lg bg-bad-soft px-3 py-2 text-[13px] text-bad" role="alert">
              {error}
            </p>
          )}
          <Button type="submit" loading={loading} disabled={!host} className="w-full">
            Masuk
          </Button>
          <p className="text-center text-xs text-muted">
            {host ? (
              <>
                Masuk dengan akun ThingsBoard di <span className="font-mono">{host}</span>
              </>
            ) : (
              <>
                Server belum diatur. Isi <span className="font-mono">VITE_TB_URL</span> di file{' '}
                <span className="font-mono">.env</span>.
              </>
            )}
          </p>
        </form>

        <div className="mt-4 flex justify-center">
          <Button variant="ghost" size="sm" icon={Play} onClick={onDemo}>
            Coba mode demo tanpa perangkat
          </Button>
        </div>
      </div>
    </main>
  )
}
