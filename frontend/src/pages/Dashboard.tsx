import { useQuery } from '@tanstack/react-query'
import {
  CalendarDays,
  ClipboardCheck,
  Package,
  Palmtree,
  Settings,
  Users,
} from 'lucide-react'
import { Navigate, Link } from 'react-router-dom'

import { leave, users } from '../api/endpoints'
import type { UserRole } from '../api/types'
import { useAuthStore } from '../stores/authStore'

type AppTile = {
  to: string
  label: string
  description: string
  icon: typeof Palmtree
  roles?: readonly UserRole[]
}

const apps: AppTile[] = [
  {
    to: '/leave',
    label: 'Leave',
    description: 'Requests, balance, approvals',
    icon: Palmtree,
  },
  {
    to: '/calendar',
    label: 'Calendar',
    description: 'Team & company leave',
    icon: CalendarDays,
  },
  {
    to: '/holidays',
    label: 'Holidays',
    description: 'Public holiday calendar',
    icon: CalendarDays,
    roles: ['hr', 'hr_lead', 'super_admin'],
  },
  {
    to: '/inventory',
    label: 'Inventory',
    description: 'Equipment, requests & barcodes',
    icon: Package,
  },
  {
    to: '/approvals',
    label: 'Approvals',
    description: 'Leave decisions',
    icon: ClipboardCheck,
    roles: ['hr', 'hr_lead', 'super_admin', 'team_lead'],
  },
  {
    to: '/hr',
    label: 'HR · Team',
    description: 'People & teams',
    icon: Users,
    roles: ['hr', 'hr_lead', 'super_admin'],
  },
  {
    to: '/settings',
    label: 'Settings',
    description: 'Your profile',
    icon: Settings,
  },
]

function visibleApps(role: UserRole | undefined): AppTile[] {
  return apps.filter((a) => {
    if (!a.roles) return true
    return role ? (a.roles as readonly UserRole[]).includes(role) : false
  })
}

export function DashboardPage() {
  const user = useAuthStore((s) => s.user)
  if (user?.role === 'platform_admin') {
    return <Navigate to="/platform" replace />
  }

  const { data: teams } = useQuery({ queryKey: ['teams'], queryFn: users.teams })
  const { data: mine } = useQuery({ queryKey: ['leave-mine'], queryFn: leave.mine })

  const pending =
    mine?.filter(
      (r) =>
        r.status === 'pending_hr_lead' ||
        r.status === 'pending_team_lead' ||
        r.status === 'pending_admin',
    ).length ?? 0

  const tiles = visibleApps(user?.role)

  return (
    <div>
      <h1 className="text-2xl font-semibold" style={{ color: 'var(--ce-fg)' }}>
        Dashboard
      </h1>
      <p className="mt-1" style={{ color: 'var(--ce-muted)' }}>
        Welcome back, {user?.full_name}. Open an app below.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <div
          className="rounded-xl border p-5"
          style={{ borderColor: 'var(--ce-border)', backgroundColor: 'var(--ce-card)' }}
        >
          <div className="text-sm" style={{ color: 'var(--ce-muted)' }}>
            Leave balance
          </div>
          <div className="mt-1 text-3xl font-semibold" style={{ color: 'var(--ce-fg)' }}>
            {user?.leave_balance ?? '—'}
          </div>
          <div className="text-xs" style={{ color: 'var(--ce-muted)' }}>
            days
          </div>
        </div>
        <div
          className="rounded-xl border p-5"
          style={{ borderColor: 'var(--ce-border)', backgroundColor: 'var(--ce-card)' }}
        >
          <div className="text-sm" style={{ color: 'var(--ce-muted)' }}>
            My pending leave
          </div>
          <div className="mt-1 text-3xl font-semibold text-amber-500">{pending}</div>
        </div>
        <div
          className="rounded-xl border p-5"
          style={{ borderColor: 'var(--ce-border)', backgroundColor: 'var(--ce-card)' }}
        >
          <div className="text-sm" style={{ color: 'var(--ce-muted)' }}>
            Teams
          </div>
          <div className="mt-1 text-3xl font-semibold" style={{ color: 'var(--ce-fg)' }}>
            {teams?.length ?? '—'}
          </div>
        </div>
      </div>

      <h2 className="mt-12 text-sm font-medium uppercase tracking-wider" style={{ color: 'var(--ce-muted)' }}>
        Apps
      </h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {tiles.map(({ to, label, description, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className="group flex gap-4 rounded-xl border p-5 transition-colors hover:border-indigo-500/40 hover:bg-[var(--ce-card-hover)]"
            style={{
              borderColor: 'var(--ce-border)',
              backgroundColor: 'var(--ce-card)',
            }}
          >
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-indigo-600/20 text-indigo-300 group-hover:bg-indigo-600/30">
              <Icon className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <div className="font-semibold" style={{ color: 'var(--ce-fg)' }}>
                {label}
              </div>
              <div className="mt-0.5 text-sm" style={{ color: 'var(--ce-muted)' }}>
                {description}
              </div>
            </div>
          </Link>
        ))}
      </div>

    </div>
  )
}
