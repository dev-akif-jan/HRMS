import { useAuthStore } from '../stores/authStore'
import type { TokenResponse, UserPublic } from './types'

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

async function parseJson<T>(res: Response): Promise<T> {
  const text = await res.text()
  if (!text) return {} as T
  try {
    return JSON.parse(text) as T
  } catch {
    throw new ApiError(res.status, 'Invalid JSON response')
  }
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { accessToken, refreshToken, setSession, clearSession } = useAuthStore.getState()
  const headers = new Headers(init.headers)
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`)
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  const url = path.startsWith('http') ? path : `${import.meta.env.VITE_API_BASE_URL ?? ''}${path}`
  let res = await fetch(url, { ...init, headers })

  if (res.status === 401 && refreshToken && !path.includes('/auth/refresh')) {
    const r2 = await fetch(`${import.meta.env.VITE_API_BASE_URL ?? ''}/api/v1/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: refreshToken }),
    })
    if (r2.ok) {
      const data = (await parseJson<TokenResponse>(r2)) as TokenResponse
      setSession(data.access_token, data.refresh_token, data.user)
      const h2 = new Headers(init.headers)
      h2.set('Authorization', `Bearer ${data.access_token}`)
      if (init.body && !h2.has('Content-Type')) h2.set('Content-Type', 'application/json')
      res = await fetch(url, { ...init, headers: h2 })
    } else {
      clearSession()
    }
  }

  if (!res.ok) {
    const errBody = await res.text()
    let msg = res.statusText
    try {
      const j = JSON.parse(errBody) as { detail?: string | Array<{ msg: string }> }
      if (typeof j.detail === 'string') msg = j.detail
      else if (Array.isArray(j.detail)) msg = j.detail.map((x) => x.msg).join(', ')
    } catch {
      if (errBody) msg = errBody
    }
    throw new ApiError(res.status, msg)
  }

  return parseJson<T>(res)
}

export async function loginRequest(email: string, password: string): Promise<TokenResponse> {
  const url = `${import.meta.env.VITE_API_BASE_URL ?? ''}/api/v1/auth/login`
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  const text = await res.text()
  if (!res.ok) {
    let msg = res.statusText
    try {
      const j = JSON.parse(text) as { detail?: string }
      if (typeof j.detail === 'string') msg = j.detail
    } catch {
      if (text) msg = text
    }
    throw new ApiError(res.status, msg)
  }
  return JSON.parse(text) as TokenResponse
}

export async function fetchMe(): Promise<UserPublic> {
  return apiFetch<UserPublic>('/api/v1/auth/me')
}

export async function logoutRequest(): Promise<void> {
  const { refreshToken, clearSession } = useAuthStore.getState()
  try {
    await apiFetch('/api/v1/auth/logout', {
      method: 'POST',
      body: JSON.stringify({ refresh_token: refreshToken }),
    })
  } finally {
    clearSession()
  }
}
