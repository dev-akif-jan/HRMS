import { clsx } from 'clsx'
import {
  Building2,
  CalendarDays,
  ClipboardCheck,
  LayoutDashboard,
  LogOut,
  Moon,
  Package,
  Palmtree,
  Settings,
  Sun,
  Users,
} from 'lucide-react'
import { NavLink, Outlet, Navigate, useLocation } from 'react-router-dom'

import { logoutRequest } from '../api/client'
import type { UserRole } from '../api/types'
import { useAuthStore } from '../stores/authStore'
import { useThemeStore } from '../stores/themeStore'

const companyNav = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/leave', label: 'My leave', icon: Palmtree },
  { to: '/inventory', label: 'Inventory', icon: Package },
  {
    to: '/approvals',
    label: 'Approvals',
    icon: ClipboardCheck,
    roles: ['hr', 'hr_lead', 'super_admin', 'team_lead'] as const,
  },
  { to: '/holidays', label: 'Holidays', icon: CalendarDays, roles: ['hr', 'hr_lead', 'super_admin'] as const },
  { to: '/hr', label: 'HR · Team', icon: Users, roles: ['hr', 'hr_lead', 'super_admin'] as const },
  { to: '/settings', label: 'Settings', icon: Settings },
]

const platformNav = [
  { to: '/platform', label: 'Companies', icon: Building2, end: true },
  { to: '/settings', label: 'Settings', icon: Settings },
]

const hrRoles: UserRole[] = ['hr', 'hr_lead', 'super_admin']

export function Layout() {
  const user = useAuthStore((s) => s.user)
  const theme = useThemeStore((s) => s.theme)
  const toggleTheme = useThemeStore((s) => s.toggleTheme)
  const loc = useLocation()
  const isPlatform = user?.role === 'platform_admin'

  const allowedForPlatform = ['/platform', '/settings']
  if (isPlatform && !allowedForPlatform.includes(loc.pathname)) {
    return <Navigate to="/platform" replace />
  }
  if (!isPlatform && loc.pathname === '/platform') {
    return <Navigate to="/" replace />
  }
  if (user && !hrRoles.includes(user.role) && loc.pathname === '/hr') {
    return <Navigate to="/" replace />
  }

  const nav = isPlatform ? platformNav : companyNav

  async function onLogout() {
    await logoutRequest()
    window.location.href = '/login'
  }

  return (
    <div className="flex min-h-screen">
      <aside
        className="w-56 shrink-0 border-r p-4"
        style={{ backgroundColor: 'var(--ce-aside)', borderColor: 'var(--ce-border)' }}
      >
        <div className="mb-8 px-2">
          <div
            className="text-xs font-medium uppercase tracking-wider"
            style={{ color: 'var(--ce-brand-label)' }}
          >
            Codeexpedition
          </div>
          <div className="mt-1 text-lg font-semibold" style={{ color: 'var(--ce-fg)' }}>
            {isPlatform ? 'Platform' : 'Internal'}
          </div>
        </div>
        <nav className="flex flex-col gap-1">
          {nav
            .filter((item) => {
              if (!('roles' in item) || !item.roles) return true
              const roles = item.roles as readonly UserRole[]
              return !!user && roles.includes(user.role)
            })
            .map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  clsx(
                    'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-indigo-600/20'
                      : 'hover:bg-[var(--ce-subtle-hover)] hover:[color:var(--ce-nav-hover-text)]',
                  )
                }
                style={({ isActive }) =>
                  ({ color: isActive ? 'var(--ce-fg)' : 'var(--ce-nav-muted)' })
                }
              >
                <Icon className="h-4 w-4 shrink-0 opacity-80" />
                {label}
              </NavLink>
            ))}
        </nav>
        <button
          type="button"
          onClick={() => void onLogout()}
          className="mt-8 flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-[var(--ce-subtle-hover)]"
          style={{ color: 'var(--ce-muted)' }}
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </button>
      </aside>
      <div className="min-w-0 flex-1">
        <header
          className="border-b px-8 py-4 backdrop-blur"
          style={{
            backgroundColor: 'var(--ce-header-bg)',
            borderColor: 'var(--ce-border)',
          }}
        >
          <div className="flex items-center justify-between gap-4">
            <div />
            {user && (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => toggleTheme()}
                  className="rounded-lg border p-2 transition-colors hover:bg-[var(--ce-subtle-hover)]"
                  style={{ borderColor: 'var(--ce-border)', color: 'var(--ce-fg)' }}
                  title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
                  aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                >
                  {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                </button>
                <div className="text-right text-sm">
                  <div className="font-medium" style={{ color: 'var(--ce-fg)' }}>
                    {user.full_name}
                  </div>
                  <div style={{ color: 'var(--ce-muted)' }}>
                    {user.role.replace(/_/g, ' ')}
                    {!isPlatform && <> · {user.leave_balance} days balance</>}
                  </div>
                </div>
              </div>
            )}
          </div>
        </header>
        <main className="p-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
