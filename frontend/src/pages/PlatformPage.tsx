import { useQuery } from '@tanstack/react-query'
import { Building2 } from 'lucide-react'

import { platform } from '../api/endpoints'

export function PlatformPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['platform-companies'],
    queryFn: platform.companies,
  })

  return (
    <div>
      <h1 className="text-2xl font-semibold text-white">Companies</h1>
      <p className="mt-1 text-slate-400">
        Platform administrators manage tenants here. Company HR uses the main app after signing in with a
        company account.
      </p>

      <div className="mt-8 overflow-hidden rounded-xl border border-[var(--ce-border)] bg-[var(--ce-card)]">
        {isLoading && <div className="p-6 text-slate-400">Loading…</div>}
        {error && (
          <div className="p-6 text-rose-400">
            {(error as Error).message || 'Could not load companies'}
          </div>
        )}
        {data && data.length === 0 && (
          <div className="flex flex-col items-center gap-2 p-10 text-slate-500">
            <Building2 className="h-10 w-10 opacity-40" />
            <p>No companies yet. Create one via the API (POST /api/v1/platform/companies).</p>
          </div>
        )}
        {data && data.length > 0 && (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--ce-border)] bg-[var(--ce-table-head)] text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Slug</th>
                <th className="px-4 py-3 font-medium">Workflow</th>
              </tr>
            </thead>
            <tbody>
              {data.map((c) => (
                <tr key={c.id} className="border-b border-white/5 text-slate-200 last:border-0">
                  <td className="px-4 py-3 font-medium text-white">{c.name}</td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-400">{c.slug}</td>
                  <td className="px-4 py-3 text-slate-400">
                    TL: {c.require_team_lead_approval ? 'yes' : 'no'} · Final:{' '}
                    {c.require_admin_approval ? 'yes' : 'no'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
