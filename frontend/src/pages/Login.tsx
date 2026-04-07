import { Moon, Sun } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'

import { loginRequest } from '../api/client'
import { useAuthStore } from '../stores/authStore'
import { useThemeStore } from '../stores/themeStore'

export function LoginPage() {
  const nav = useNavigate()
  const loc = useLocation()
  const setSession = useAuthStore((s) => s.setSession)
  const theme = useThemeStore((s) => s.theme)
  const toggleTheme = useThemeStore((s) => s.toggleTheme)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const data = await loginRequest(email, password)
      setSession(data.access_token, data.refresh_token, data.user)
      const to = (loc.state as { from?: string } | null)?.from ?? '/'
      nav(to, { replace: true })
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Login failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="relative flex min-h-screen items-center justify-center px-4"
      style={{ backgroundColor: 'var(--ce-bg)' }}
    >
      <button
        type="button"
        onClick={() => toggleTheme()}
        className="absolute right-4 top-4 rounded-lg border p-2 transition-colors hover:bg-[var(--ce-subtle-hover)]"
        style={{ borderColor: 'var(--ce-border)', color: 'var(--ce-fg)' }}
        title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
        aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
      >
        {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </button>
      <div
        className="w-full max-w-md rounded-2xl border p-8 shadow-xl"
        style={{
          borderColor: 'var(--ce-border)',
          backgroundColor: 'var(--ce-card)',
          boxShadow: `0 25px 50px -12px var(--ce-shadow-login)`,
        }}
      >
        <h1 className="text-center text-2xl font-semibold" style={{ color: 'var(--ce-fg)' }}>
          Sign in
        </h1>
        <p className="mt-2 text-center text-sm" style={{ color: 'var(--ce-muted)' }}>
          Codeexpedition internal platform
        </p>
        <form onSubmit={(e) => void onSubmit(e)} className="mt-8 flex flex-col gap-4">
          <div>
            <label htmlFor="email" className="block text-xs font-medium" style={{ color: 'var(--ce-muted)' }}>
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="mt-1 w-full rounded-lg border px-3 py-2 outline-none ring-indigo-500/50 focus:ring-2"
              style={{
                borderColor: 'var(--ce-border)',
                backgroundColor: 'var(--ce-input)',
                color: 'var(--ce-fg)',
              }}
            />
          </div>
          <div>
            <label
              htmlFor="password"
              className="block text-xs font-medium"
              style={{ color: 'var(--ce-muted)' }}
            >
              Password
            </label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="mt-1 w-full rounded-lg border px-3 py-2 outline-none ring-indigo-500/50 focus:ring-2"
              style={{
                borderColor: 'var(--ce-border)',
                backgroundColor: 'var(--ce-input)',
                color: 'var(--ce-fg)',
              }}
            />
          </div>
          {error && (
            <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</p>
          )}
          <button
            type="submit"
            disabled={loading}
            className="mt-2 rounded-lg bg-indigo-600 py-2.5 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
        <p className="mt-6 text-center text-xs" style={{ color: 'var(--ce-muted)' }}>
          Default dev user is created on first API start (see backend README / bootstrap env).
        </p>
      </div>
    </div>
  )
}
