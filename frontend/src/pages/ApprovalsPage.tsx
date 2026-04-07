import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { clsx } from 'clsx'
import { History, Inbox } from 'lucide-react'
import { useState } from 'react'

import { leave } from '../api/endpoints'
import type { LeaveRequest } from '../api/types'
import { useAuthStore } from '../stores/authStore'
import { formatLeaveDaysLabel } from '../utils/leaveDays'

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

type ApprovalsTab = 'pending' | 'history'

function myDecisionLines(req: LeaveRequest, myId: string) {
  const lines: { label: string; at: string; comment: string | null }[] = []
  if (req.team_lead_id != null && req.team_lead_id === myId && req.team_lead_action_at) {
    lines.push({
      label: 'Team / HR Lead stage',
      at: new Date(req.team_lead_action_at).toLocaleString(),
      comment: req.team_lead_comment,
    })
  }
  if (req.admin_id != null && req.admin_id === myId && req.admin_action_at) {
    lines.push({
      label: 'Final HR',
      at: new Date(req.admin_action_at).toLocaleString(),
      comment: req.admin_comment,
    })
  }
  return lines
}

export function ApprovalsPage() {
  const qc = useQueryClient()
  const user = useAuthStore((s) => s.user)
  const [tab, setTab] = useState<ApprovalsTab>('pending')
  const { data, isLoading } = useQuery({ queryKey: ['leave-pending'], queryFn: leave.pending })
  const { data: history, isLoading: loadingHistory } = useQuery({
    queryKey: ['leave-approval-history'],
    queryFn: leave.myApprovalHistory,
    enabled: tab === 'history',
  })
  const [comment, setComment] = useState<Record<string, string>>({})

  const mut = useMutation({
    mutationFn: ({ id, approve }: { id: string; approve: boolean }) =>
      leave.decide(id, approve, comment[id] ?? null),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['leave-pending'] })
      void qc.invalidateQueries({ queryKey: ['leave-approval-history'] })
      void qc.invalidateQueries({ queryKey: ['calendar'] })
      void qc.invalidateQueries({ queryKey: ['leave-mine'] })
    },
  })

  const myId = user?.id ?? ''

  return (
    <div>
      <h1 className="text-2xl font-semibold text-white">Approvals</h1>
      <p className="mt-1 text-slate-400">
        Act on pending leave, then review decisions you already made in <strong className="font-medium text-slate-300">My history</strong>.
      </p>

      <div
        className="mt-6 flex gap-1 rounded-xl border border-[var(--ce-border)] bg-[var(--ce-card)] p-1"
        role="tablist"
        aria-label="Approvals views"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'pending'}
          className={clsx(
            'flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-medium transition-colors',
            tab === 'pending'
              ? 'bg-indigo-600/35 text-white shadow-sm shadow-indigo-900/20'
              : 'text-slate-400 hover:bg-[var(--ce-subtle-hover)] hover:text-slate-200',
          )}
          onClick={() => setTab('pending')}
        >
          <Inbox className="h-4 w-4 shrink-0 opacity-90" aria-hidden />
          Pending
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'history'}
          className={clsx(
            'flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-medium transition-colors',
            tab === 'history'
              ? 'bg-indigo-600/35 text-white shadow-sm shadow-indigo-900/20'
              : 'text-slate-400 hover:bg-[var(--ce-subtle-hover)] hover:text-slate-200',
          )}
          onClick={() => setTab('history')}
        >
          <History className="h-4 w-4 shrink-0 opacity-90" aria-hidden />
          My history
        </button>
      </div>

      {tab === 'pending' && (
        <div role="tabpanel" className="mt-8">
          {isLoading && <p className="text-slate-500">Loading…</p>}

          <ul className="space-y-4">
            {data?.length === 0 && !isLoading && (
              <li className="text-slate-500">No pending requests.</li>
            )}
            {data?.map((r) => (
              <li
                key={r.id}
                className="rounded-xl border border-[var(--ce-border)] bg-[var(--ce-card)] p-4 text-sm"
              >
                <div className="flex flex-wrap justify-between gap-2">
                  <div>
                    <div className="font-medium text-white">{r.employee_name ?? r.employee_id}</div>
                    <div className="text-slate-400">
                      {r.leave_type_name} · {r.start_date} → {r.end_date} (
                      {formatLeaveDaysLabel(r.total_days)})
                    </div>
                    <div className="mt-1 text-xs uppercase text-amber-300/90">{statusLabel(r.status)}</div>
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                    <input
                      placeholder="Comment"
                      value={comment[r.id] ?? ''}
                      onChange={(e) => setComment((c) => ({ ...c, [r.id]: e.target.value }))}
                      className="rounded border border-[var(--ce-border)] bg-[var(--ce-input)] px-2 py-1 text-white"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={mut.isPending}
                        onClick={() => mut.mutate({ id: r.id, approve: true })}
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 text-white hover:bg-emerald-500"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={mut.isPending}
                        onClick={() => mut.mutate({ id: r.id, approve: false })}
                        className="rounded-lg bg-red-600/80 px-3 py-1.5 text-white hover:bg-red-600"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {tab === 'history' && (
        <div role="tabpanel" className="mt-8">
          <p className="mb-4 text-sm text-slate-500">
            Leave you approved or rejected as team lead, HR Lead, or final HR. Outcome shows the current request
            status.
          </p>
          {loadingHistory && <p className="text-slate-500">Loading…</p>}
          <ul className="space-y-4">
            {!loadingHistory && history?.length === 0 && (
              <li className="text-slate-500">No past decisions yet.</li>
            )}
            {history?.map((r) => {
              const lines = myId ? myDecisionLines(r, myId) : []
              return (
                <li
                  key={r.id}
                  className="rounded-xl border border-[var(--ce-border)] bg-[var(--ce-card)] p-4 text-sm"
                >
                  <div className="font-medium text-white">{r.employee_name ?? r.employee_id}</div>
                  <div className="mt-0.5 text-slate-400">
                    {r.leave_type_name} · {r.start_date} → {r.end_date} (
                    {formatLeaveDaysLabel(r.total_days)})
                  </div>
                  <div
                    className={clsx(
                      'mt-2 text-xs font-medium uppercase tracking-wide',
                      r.status === 'approved'
                        ? 'text-emerald-400'
                        : r.status === 'rejected'
                          ? 'text-red-400'
                          : 'text-slate-400',
                    )}
                  >
                    Outcome: {statusLabel(r.status)}
                  </div>
                  {lines.length > 0 && (
                    <ul className="mt-3 space-y-2 border-t border-[var(--ce-border)] pt-3 text-xs text-slate-500">
                      {lines.map((line) => (
                        <li key={`${r.id}-${line.label}-${line.at}`}>
                          <span className="text-slate-400">{line.label}</span>
                          <span className="mx-1.5 text-slate-600">·</span>
                          <span>{line.at}</span>
                          {line.comment ? (
                            <div className="mt-0.5 text-slate-600">“{line.comment}”</div>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}
