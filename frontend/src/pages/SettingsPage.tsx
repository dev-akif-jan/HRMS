import { useQuery } from '@tanstack/react-query'

import { auth } from '../api/endpoints'
import { useAuthStore } from '../stores/authStore'

export function SettingsPage() {
  const setUser = useAuthStore((s) => s.updateUser)
  const { data, isLoading } = useQuery({
    queryKey: ['me'],
    queryFn: async () => {
      const u = await auth.me()
      setUser(u)
      return u
    },
  })

  if (isLoading) return <p className="text-slate-500">Loading…</p>

  return (
    <div>
      <h1 className="text-2xl font-semibold text-white">Settings</h1>
      <p className="mt-1 text-slate-400">Your profile (read-only).</p>
      <dl className="mt-8 max-w-md space-y-3 rounded-xl border border-[var(--ce-border)] bg-[var(--ce-card)] p-6 text-sm">
        <div>
          <dt className="text-slate-500">Name</dt>
          <dd className="text-white">{data?.full_name}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Email</dt>
          <dd className="text-white">{data?.email}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Role</dt>
          <dd className="text-white">{data?.role.replace('_', ' ')}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Leave balance</dt>
          <dd className="text-white">{data?.leave_balance} days</dd>
        </div>
      </dl>
    </div>
  )
}
