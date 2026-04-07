import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Calendar } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

import { auth, leave } from '../api/endpoints'
import type { LeaveRequest } from '../api/types'
import { useAuthStore } from '../stores/authStore'
import { computeLeaveTotalDays, formatLeaveDaysLabel } from '../utils/leaveDays'

/** Local calendar date as YYYY-MM-DD (for `<input type="date" />`). */
function localISODate(d = new Date()): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function statusLabel(s: LeaveRequest['status']) {
  const map: Record<string, string> = {
    pending_hr_lead: 'Pending HR Lead',
    pending_team_lead: 'Pending team lead',
    pending_admin: 'Pending HR',
    approved: 'Approved',
    rejected: 'Rejected',
    cancelled: 'Cancelled',
  }
  return map[s] ?? s
}

export function LeavePage() {
  const qc = useQueryClient()
  const token = useAuthStore((s) => s.accessToken)
  const updateUser = useAuthStore((s) => s.updateUser)

  const { data: profile, isLoading: loadingProfile } = useQuery({
    queryKey: ['auth-me'],
    queryFn: auth.me,
    enabled: !!token,
  })

  useEffect(() => {
    if (profile) updateUser(profile)
  }, [profile, updateUser])

  const { data: types } = useQuery({ queryKey: ['leave-types'], queryFn: leave.types })
  const { data: mine } = useQuery({ queryKey: ['leave-mine'], queryFn: leave.mine })

  const [leaveTypeId, setLeaveTypeId] = useState('')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [reason, setReason] = useState('')
  const [halfDay, setHalfDay] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const minStart = useMemo(() => localISODate(), [])
  const minEnd = start && start >= minStart ? start : minStart

  const isSingleDay = Boolean(start && end && start === end)

  useEffect(() => {
    if (!isSingleDay) setHalfDay(false)
  }, [isSingleDay])

  const previewTotal = useMemo(
    () => computeLeaveTotalDays(start, end, halfDay),
    [start, end, halfDay],
  )

  const createMut = useMutation({
    mutationFn: () =>
      leave.create({
        leave_type_id: leaveTypeId,
        start_date: start,
        end_date: end,
        reason: reason || null,
        is_half_day: isSingleDay && halfDay,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['leave-mine'] })
      void qc.invalidateQueries({ queryKey: ['calendar'] })
      void qc.invalidateQueries({ queryKey: ['auth-me'] })
      setReason('')
      setFormError(null)
    },
    onError: (e: Error) => setFormError(e.message),
  })

  return (
    <div>
      <h1 className="text-2xl font-semibold text-white">My leave</h1>
      <p className="mt-1 text-slate-400">Apply for leave and track your requests.</p>

      <div className="mt-8 rounded-xl border border-emerald-500/25 bg-emerald-950/25 px-5 py-4 sm:px-6">
        <div className="text-xs font-semibold uppercase tracking-wider text-emerald-200/90">Your leave quota</div>
        {loadingProfile ? (
          <div className="mt-2 h-9 w-24 animate-pulse rounded bg-white/10" />
        ) : (
          <div className="mt-1 flex flex-wrap items-baseline gap-2">
            <span className="text-3xl font-semibold tabular-nums text-white">
              {profile?.leave_balance ?? '—'}
            </span>
            <span className="text-sm text-slate-400">days available</span>
          </div>
        )}
        <p className="mt-2 max-w-2xl text-xs leading-relaxed text-slate-500">
          This balance is used for leave types that deduct days when a request is approved. Your HR team sets and
          can update this quota for each person in{' '}
          <strong className="font-medium text-slate-400">HR · Team → People → Directory</strong>.
        </p>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <div className="rounded-xl border border-[var(--ce-border)] bg-[var(--ce-card)] p-6">
          <h2 className="text-lg font-medium text-white">New request</h2>
          <form
            className="mt-4 flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault()
              if (!leaveTypeId || !start || !end || previewTotal === null) return
              createMut.mutate()
            }}
          >
            <label className="text-xs text-slate-500">
              Leave type
              <select
                value={leaveTypeId}
                onChange={(e) => setLeaveTypeId(e.target.value)}
                required
                className="mt-1 w-full rounded-lg border border-[var(--ce-border)] bg-[var(--ce-input)] px-3 py-2 text-white"
              >
                <option value="">Select…</option>
                {types?.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="grid gap-3 sm:grid-cols-2 [color-scheme:dark]">
              <label className="text-xs text-slate-500">
                <span className="mb-1 flex items-center gap-1.5 font-medium text-slate-400">
                  <Calendar className="h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden />
                  Start date
                </span>
                <input
                  type="date"
                  value={start}
                  min={minStart}
                  onChange={(e) => {
                    const v = e.target.value
                    setStart(v)
                    if (end && v && end < v) setEnd(v)
                  }}
                  required
                  className="mt-1 w-full cursor-pointer rounded-lg border border-[var(--ce-border)] bg-[var(--ce-input)] px-3 py-2 text-sm text-white"
                />
              </label>
              <label className="text-xs text-slate-500">
                <span className="mb-1 flex items-center gap-1.5 font-medium text-slate-400">
                  <Calendar className="h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden />
                  End date
                </span>
                <input
                  type="date"
                  value={end}
                  min={minEnd}
                  onChange={(e) => setEnd(e.target.value)}
                  required
                  className="mt-1 w-full cursor-pointer rounded-lg border border-[var(--ce-border)] bg-[var(--ce-input)] px-3 py-2 text-sm text-white"
                />
              </label>
            </div>

            {isSingleDay && (
              <fieldset className="rounded-lg border border-[var(--ce-border)] bg-[var(--ce-input)]/50 px-3 py-3">
                <legend className="px-1 text-xs font-medium text-slate-400">Day length</legend>
                <div className="mt-2 flex flex-wrap gap-4">
                  <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-200">
                    <input
                      type="radio"
                      name="day-length"
                      className="border-white/20 text-indigo-600 focus:ring-indigo-500/40"
                      checked={!halfDay}
                      onChange={() => setHalfDay(false)}
                    />
                    Full day (1)
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-200">
                    <input
                      type="radio"
                      name="day-length"
                      className="border-white/20 text-indigo-600 focus:ring-indigo-500/40"
                      checked={halfDay}
                      onChange={() => setHalfDay(true)}
                    />
                    Half day (0.5)
                  </label>
                </div>
              </fieldset>
            )}

            {previewTotal !== null && (
              <p className="text-xs text-slate-500">
                Total:{' '}
                <strong className="font-medium text-slate-200">{formatLeaveDaysLabel(previewTotal)}</strong>
              </p>
            )}

            <label className="text-xs text-slate-500">
              Reason (optional)
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
                className="mt-1 w-full rounded-lg border border-[var(--ce-border)] bg-[var(--ce-input)] px-3 py-2 text-white"
              />
            </label>
            {formError && <p className="text-sm text-red-400">{formError}</p>}
            <button
              type="submit"
              disabled={createMut.isPending}
              className="rounded-lg bg-indigo-600 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              {createMut.isPending ? 'Submitting…' : 'Submit request'}
            </button>
          </form>
        </div>

        <div>
          <h2 className="text-lg font-medium text-white">History</h2>
          <ul className="mt-4 space-y-3">
            {mine?.length === 0 && (
              <li className="text-sm text-slate-500">No requests yet.</li>
            )}
            {mine?.map((r) => (
              <li
                key={r.id}
                className="rounded-lg border border-[var(--ce-border)] bg-[var(--ce-card)] px-4 py-3 text-sm"
              >
                <div className="flex justify-between gap-2">
                  <span className="font-medium text-white">{r.leave_type_name}</span>
                  <span
                    className={
                      r.status === 'approved'
                        ? 'text-emerald-400'
                        : r.status === 'rejected'
                          ? 'text-red-400'
                          : 'text-amber-300'
                    }
                  >
                    {statusLabel(r.status)}
                  </span>
                </div>
                <div className="mt-1 text-slate-500">
                  {r.start_date} → {r.end_date} · {formatLeaveDaysLabel(r.total_days)}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}
