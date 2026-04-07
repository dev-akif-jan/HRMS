import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { clsx } from 'clsx'
import { Building2, Network, Plus, UserCircle, UserPlus, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

import { hr, users } from '../api/endpoints'
import type { Team, UserPublic } from '../api/types'
import { useAuthStore } from '../stores/authStore'

type InviteRole =
  | 'employee'
  | 'team_lead'
  | 'hr'
  | 'hr_lead'
  | 'inventory_admin'
  | 'super_admin'

function generatePassword(): string {
  const chars = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789'
  let s = ''
  for (let i = 0; i < 14; i++) {
    const c = chars[Math.floor(Math.random() * chars.length)]
    if (c) s += c
  }
  return `${s}!2a`
}

function roleLabel(r: UserPublic['role']): string {
  return r.replace(/_/g, ' ')
}

type HrTab = 'people' | 'teams'

export function HrPage() {
  const qc = useQueryClient()
  const myUserId = useAuthStore((s) => s.user?.id)
  const { data: workflow } = useQuery({
    queryKey: ['hr-workflow'],
    queryFn: hr.companyWorkflow,
  })
  const { data: employees, isLoading: loadingEmp, error: errEmp } = useQuery({
    queryKey: ['hr-employees'],
    queryFn: hr.employees,
  })
  const { data: teams, isLoading: loadingTeams } = useQuery({
    queryKey: ['teams'],
    queryFn: users.teams,
  })

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [role, setRole] = useState<InviteRole>('employee')
  const [teamId, setTeamId] = useState('')
  const [leaveBalance, setLeaveBalance] = useState(25)
  const [inviteErr, setInviteErr] = useState<string | null>(null)

  const [newTeamName, setNewTeamName] = useState('')
  const [newTeamDescription, setNewTeamDescription] = useState('')
  const [teamErr, setTeamErr] = useState<string | null>(null)
  const [hrTab, setHrTab] = useState<HrTab>('people')
  const [inviteModalOpen, setInviteModalOpen] = useState(false)
  const [teamModalOpen, setTeamModalOpen] = useState(false)

  const inviteMut = useMutation({
    mutationFn: () =>
      hr.createEmployee({
        email: email.trim(),
        password,
        full_name: fullName.trim(),
        role,
        team_id: teamId || null,
        leave_balance: leaveBalance,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['hr-employees'] })
      setInviteErr(null)
      setEmail('')
      setPassword('')
      setFullName('')
      setTeamId('')
      setLeaveBalance(25)
      setRole('employee')
      setInviteModalOpen(false)
    },
    onError: (e: Error) => setInviteErr(e.message),
  })

  const createTeamMut = useMutation({
    mutationFn: () =>
      hr.createTeam({
        name: newTeamName.trim(),
        description: newTeamDescription.trim() ? newTeamDescription.trim() : null,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['teams'] })
      setTeamErr(null)
      setNewTeamName('')
      setNewTeamDescription('')
      setTeamModalOpen(false)
    },
    onError: (e: Error) => setTeamErr(e.message),
  })

  useEffect(() => {
    if (!inviteModalOpen && !teamModalOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setInviteModalOpen(false)
        setTeamModalOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [inviteModalOpen, teamModalOpen])

  const assignTeamMut = useMutation({
    mutationFn: ({ userId, tid }: { userId: string; tid: string | null }) =>
      hr.assignTeam(userId, tid),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['hr-employees'] }),
  })

  const balanceMut = useMutation({
    mutationFn: ({ userId, balance }: { userId: string; balance: number }) =>
      hr.setLeaveBalance(userId, balance),
    onSuccess: (_data, { userId }) => {
      void qc.invalidateQueries({ queryKey: ['hr-employees'] })
      if (myUserId && userId === myUserId) {
        void qc.invalidateQueries({ queryKey: ['auth-me'] })
      }
    },
  })

  const setLeadMut = useMutation({
    mutationFn: ({ teamId: tid, leadId }: { teamId: string; leadId: string | null }) =>
      hr.setTeamLead(tid, leadId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['teams'] })
      void qc.invalidateQueries({ queryKey: ['hr-employees'] })
    },
  })

  const updateTeamMut = useMutation({
    mutationFn: (args: { teamId: string; name: string; description: string | null }) =>
      hr.updateTeam(args.teamId, { name: args.name, description: args.description }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['teams'] }),
  })

  return (
    <div className="max-w-5xl space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-white">HR · People &amp; teams</h1>
        <p className="mt-1 text-slate-400">
          Switch between <strong className="font-medium text-slate-300">People</strong> (invites &amp; directory)
          and <strong className="font-medium text-slate-300">Teams</strong> (structure &amp; org map). Leave rules
          below apply to both.
        </p>
      </div>

      {workflow && (
        <div className="rounded-xl border border-indigo-500/25 bg-indigo-950/30 px-4 py-3 text-sm text-indigo-100/95">
          <div className="font-medium text-indigo-200">Leave approval flow for your company</div>
          <ul className="mt-2 list-inside list-disc text-slate-300">
            <li>
              Colleagues with role <strong className="text-white">HR</strong> need an{' '}
              <strong className="text-white">HR Lead</strong> to approve first (Approvals shows “Pending HR Lead”).
            </li>
            {workflow.require_team_lead_approval && (
              <li>
                Team stage: the person set as <strong className="text-white">team lead</strong> on that team
                approves first (in Approvals).
              </li>
            )}
            {!workflow.require_team_lead_approval && (
              <li>Team stage is disabled — requests skip the team lead.</li>
            )}
            {workflow.require_admin_approval && (
              <li>
                Final stage: <strong className="text-white">HR</strong> gives the final approval (same queue
                when status is “Pending HR”).
              </li>
            )}
            {!workflow.require_admin_approval && (
              <li>HR final approval is off — after the team stage (if any), the request is approved.</li>
            )}
          </ul>
        </div>
      )}

      <div
        className="flex gap-1 rounded-xl border border-[var(--ce-border)] bg-[var(--ce-card)] p-1"
        role="tablist"
        aria-label="HR workspace"
      >
        <button
          id="hr-tab-people-btn"
          type="button"
          role="tab"
          aria-selected={hrTab === 'people'}
          aria-controls="hr-tab-people"
          tabIndex={hrTab === 'people' ? 0 : -1}
          onClick={() => setHrTab('people')}
          className={clsx(
            'flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-medium transition-colors',
            hrTab === 'people'
              ? 'bg-indigo-600/35 text-white shadow-sm shadow-indigo-900/20'
              : 'text-slate-400 hover:bg-[var(--ce-subtle-hover)] hover:text-slate-200',
          )}
        >
          <UserCircle className="h-4 w-4 shrink-0 opacity-90" aria-hidden />
          People
        </button>
        <button
          id="hr-tab-teams-btn"
          type="button"
          role="tab"
          aria-selected={hrTab === 'teams'}
          aria-controls="hr-tab-teams"
          tabIndex={hrTab === 'teams' ? 0 : -1}
          onClick={() => setHrTab('teams')}
          className={clsx(
            'flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-medium transition-colors',
            hrTab === 'teams'
              ? 'bg-indigo-600/35 text-white shadow-sm shadow-indigo-900/20'
              : 'text-slate-400 hover:bg-[var(--ce-subtle-hover)] hover:text-slate-200',
          )}
        >
          <Building2 className="h-4 w-4 shrink-0 opacity-90" aria-hidden />
          Teams
        </button>
      </div>

      {hrTab === 'people' && (
        <div id="hr-tab-people" role="tabpanel" aria-labelledby="hr-tab-people-btn" className="space-y-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <p className="max-w-xl text-sm text-slate-500">
            Manage the company directory below. Use <strong className="font-medium text-slate-400">Invite user</strong>{' '}
            to add accounts (you can assign a team and leave quota in the form).
          </p>
          <button
            type="button"
            onClick={() => {
              setInviteErr(null)
              setInviteModalOpen(true)
            }}
            className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm shadow-indigo-900/30 hover:bg-indigo-500"
          >
            <UserPlus className="h-4 w-4" aria-hidden />
            Invite user
          </button>
        </div>

        <div>
          <h3 className="text-base font-semibold text-white">Directory</h3>
          <p className="mt-1 text-sm text-slate-500">
            Everyone in your company. Assign teams here, and set each person’s{' '}
            <strong className="font-medium text-slate-400">leave quota</strong> (days available for leave types
            that deduct balance). Use Save after editing the number.
          </p>
          <div className="mt-4 overflow-hidden rounded-xl border border-[var(--ce-border)] bg-[var(--ce-card)]">
            {loadingEmp && <div className="p-6 text-slate-400">Loading…</div>}
            {errEmp && (
              <div className="p-6 text-rose-400">{(errEmp as Error).message || 'Could not load employees'}</div>
            )}
            {employees && (
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[var(--ce-border)] bg-[var(--ce-table-head)] text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-medium">Name</th>
                    <th className="px-4 py-3 font-medium">Email</th>
                    <th className="px-4 py-3 font-medium">Role</th>
                    <th className="px-4 py-3 font-medium">Team</th>
                    <th className="px-4 py-3 text-right font-medium">Leave quota (days)</th>
                  </tr>
                </thead>
                <tbody>
                  {employees.map((u) => (
                    <tr key={u.id} className="border-b border-white/5 text-slate-200 last:border-0">
                      <td className="px-4 py-3 font-medium text-white">{u.full_name}</td>
                      <td className="px-4 py-3 text-slate-400">{u.email}</td>
                      <td className="px-4 py-3 capitalize text-slate-400">{roleLabel(u.role)}</td>
                      <td className="px-4 py-3">
                        <select
                          defaultValue={u.team_id ?? ''}
                          key={`${u.id}-${u.team_id}`}
                          onChange={(e) => {
                            const v = e.target.value || null
                            assignTeamMut.mutate({ userId: u.id, tid: v })
                          }}
                          className="max-w-[180px] rounded border border-[var(--ce-border)] bg-[var(--ce-input)] px-2 py-1 text-xs text-white"
                        >
                          <option value="">— None —</option>
                          {teams?.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <BalanceCell
                          user={u}
                          onSave={(b) => balanceMut.mutate({ userId: u.id, balance: b })}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
        </div>
      )}

      {hrTab === 'teams' && (
        <div id="hr-tab-teams" role="tabpanel" aria-labelledby="hr-tab-teams-btn" className="space-y-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <p className="max-w-xl text-sm text-slate-500">
            Update teams in the table, set leave approvers, and review the organization map. Use{' '}
            <strong className="font-medium text-slate-400">New team</strong> to add a team.
          </p>
          <button
            type="button"
            onClick={() => {
              setTeamErr(null)
              setTeamModalOpen(true)
            }}
            className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm shadow-indigo-900/30 hover:bg-indigo-500"
          >
            <Plus className="h-4 w-4" aria-hidden />
            New team
          </button>
        </div>

        <div className="rounded-xl border border-[var(--ce-border)] bg-[var(--ce-card)] p-6">
          <h3 className="text-base font-semibold text-white">Teams</h3>
          <p className="mt-1 text-sm text-slate-500">
            Edit name and description, assign or change the team lead (leave approver for the team stage).
          </p>

          <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-sm">
            <thead className="border-b border-[var(--ce-border)] text-slate-500">
              <tr>
                <th className="py-2 pr-4 font-medium">Team</th>
                <th className="py-2 pr-4 font-medium">Description</th>
                <th className="py-2 pr-4 font-medium">Team lead (approver)</th>
                <th className="py-2 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {teams?.map((t) => (
                <TeamRow
                  key={t.id}
                  team={t}
                  employees={employees ?? []}
                  onSaveLead={(leadId) => setLeadMut.mutate({ teamId: t.id, leadId })}
                  savingLead={setLeadMut.isPending}
                  onSaveTeamMeta={(body) => updateTeamMut.mutateAsync({ teamId: t.id, ...body })}
                  savingTeam={updateTeamMut.isPending}
                />
              ))}
            </tbody>
          </table>
          {!teams?.length && !loadingTeams && (
            <p className="py-4 text-sm text-slate-500">No teams yet. Use New team to create one.</p>
          )}
          </div>
        </div>

        {teams && employees && (
          <TeamHierarchy teams={teams} employees={employees} />
        )}
        </div>
      )}

      {inviteModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="presentation"
          onClick={() => setInviteModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="hr-invite-modal-title"
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-[var(--ce-border)] bg-[var(--ce-modal)] p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="hr-invite-modal-title" className="text-lg font-semibold text-white">
                  Invite user
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Creates an active account. Share the password securely or ask them to change it after first login.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setInviteModalOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form
              className="mt-6 grid gap-4 sm:grid-cols-2"
              onSubmit={(e) => {
                e.preventDefault()
                inviteMut.mutate()
              }}
            >
              <label className="block sm:col-span-2">
                <span className="text-xs font-medium text-slate-500">Work email</span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[var(--ce-border)] bg-[var(--ce-input)] px-3 py-2 text-sm text-white placeholder:text-slate-600 focus:border-indigo-500/50 focus:outline-none"
                  placeholder="name@company.com"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-500">Full name</span>
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[var(--ce-border)] bg-[var(--ce-input)] px-3 py-2 text-sm text-white focus:border-indigo-500/50 focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-500">Role</span>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as InviteRole)}
                  className="mt-1 w-full rounded-lg border border-[var(--ce-border)] bg-[var(--ce-input)] px-3 py-2 text-sm text-white focus:border-indigo-500/50 focus:outline-none"
                >
                  <option value="employee">Employee</option>
                  <option value="team_lead">Team lead</option>
                  <option value="inventory_admin">Inventory admin</option>
                  <option value="hr">HR</option>
                  <option value="hr_lead">HR Lead</option>
                  <option value="super_admin">Super admin (HR + inventory)</option>
                </select>
              </label>
              <label className="block sm:col-span-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-500">Initial password</span>
                  <button
                    type="button"
                    className="text-xs font-medium text-indigo-400 hover:text-indigo-300"
                    onClick={() => setPassword(generatePassword())}
                  >
                    Generate
                  </button>
                </div>
                <input
                  type="text"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[var(--ce-border)] bg-[var(--ce-input)] px-3 py-2 text-sm text-white focus:border-indigo-500/50 focus:outline-none"
                  autoComplete="new-password"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-500">Team</span>
                <select
                  value={teamId}
                  onChange={(e) => setTeamId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[var(--ce-border)] bg-[var(--ce-input)] px-3 py-2 text-sm text-white focus:border-indigo-500/50 focus:outline-none"
                >
                  <option value="">— None —</option>
                  {teams?.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-500">Starting leave quota (days)</span>
                <input
                  type="number"
                  min={0}
                  step={0.5}
                  value={leaveBalance}
                  onChange={(e) => setLeaveBalance(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-[var(--ce-border)] bg-[var(--ce-input)] px-3 py-2 text-sm text-white focus:border-indigo-500/50 focus:outline-none"
                />
              </label>
              {inviteErr && (
                <p className="sm:col-span-2 text-sm text-rose-400">{inviteErr}</p>
              )}
              <div className="flex flex-wrap gap-2 sm:col-span-2">
                <button
                  type="button"
                  onClick={() => setInviteModalOpen(false)}
                  className="rounded-lg border border-[var(--ce-border)] px-4 py-2 text-sm font-medium text-slate-300 hover:bg-[var(--ce-subtle-hover)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={inviteMut.isPending}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  {inviteMut.isPending ? 'Creating…' : 'Create user'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {teamModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="presentation"
          onClick={() => setTeamModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="hr-team-modal-title"
            className="w-full max-w-md rounded-xl border border-[var(--ce-border)] bg-[var(--ce-modal)] p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="hr-team-modal-title" className="text-lg font-semibold text-white">
                  New team
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Add a team, then set its approver in the table below.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setTeamModalOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-6 space-y-4">
              <label className="block">
                <span className="text-xs font-medium text-slate-500">Team name</span>
                <input
                  value={newTeamName}
                  onChange={(e) => setNewTeamName(e.target.value)}
                  placeholder="e.g. Engineering"
                  className="mt-1 w-full rounded-lg border border-[var(--ce-border)] bg-[var(--ce-input)] px-3 py-2 text-sm text-white placeholder:text-slate-600 focus:border-indigo-500/50 focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-500">Description (optional)</span>
                <textarea
                  value={newTeamDescription}
                  onChange={(e) => setNewTeamDescription(e.target.value)}
                  rows={2}
                  className="mt-1 w-full rounded-lg border border-[var(--ce-border)] bg-[var(--ce-input)] px-3 py-2 text-sm text-white focus:border-indigo-500/50 focus:outline-none"
                />
              </label>
              {teamErr && <p className="text-sm text-rose-400">{teamErr}</p>}
              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setTeamModalOpen(false)}
                  className="rounded-lg border border-[var(--ce-border)] px-4 py-2 text-sm font-medium text-slate-300 hover:bg-[var(--ce-subtle-hover)]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={createTeamMut.isPending || !newTeamName.trim()}
                  onClick={() => createTeamMut.mutate()}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  {createTeamMut.isPending ? 'Creating…' : 'Create team'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function TeamHierarchy({ teams, employees }: { teams: Team[]; employees: UserPublic[] }) {
  const sortedTeams = useMemo(
    () => [...teams].sort((a, b) => a.name.localeCompare(b.name)),
    [teams],
  )

  const unassigned = useMemo(
    () =>
      [...employees]
        .filter((e) => !e.team_id)
        .sort((a, b) => a.full_name.localeCompare(b.full_name)),
    [employees],
  )

  return (
    <div className="rounded-xl border border-indigo-500/20 bg-indigo-950/20 p-6">
      <div className="flex items-center gap-2 text-indigo-200">
        <Network className="h-5 w-5 shrink-0" aria-hidden />
        <h3 className="text-base font-semibold text-white">Organization map</h3>
      </div>
      <p className="mt-1 text-sm text-slate-500">
        Each team shows its leave approver (team lead) and members. Reporting lines appear when a person has a
        manager set in the system.
      </p>

      <div className="mt-6 space-y-4">
        {sortedTeams.map((team) => {
          const lead = team.team_lead_id
            ? employees.find((e) => e.id === team.team_lead_id)
            : undefined
          const members = employees
            .filter((e) => e.team_id === team.id)
            .sort((a, b) => {
              if (a.id === team.team_lead_id) return -1
              if (b.id === team.team_lead_id) return 1
              return a.full_name.localeCompare(b.full_name)
            })

          return (
            <div
              key={team.id}
              className="rounded-lg border border-[var(--ce-border)] bg-[var(--ce-input)]/90 p-4 shadow-sm shadow-black/20"
            >
              <div className="flex items-start gap-3">
                <Building2 className="mt-0.5 h-5 w-5 shrink-0 text-indigo-400" aria-hidden />
                <div className="min-w-0 flex-1">
                  <div className="text-lg font-semibold text-white">{team.name}</div>
                  {team.description ? (
                    <p className="mt-1 text-xs text-slate-500">{team.description}</p>
                  ) : null}

                  <div className="mt-4 space-y-3 border-l-2 border-indigo-500/35 pl-4">
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                        Team lead (approver)
                      </div>
                      <div className="mt-0.5 text-sm text-white">
                        {lead ? lead.full_name : '— Not assigned —'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                        Members ({members.length})
                      </div>
                      {members.length === 0 ? (
                        <p className="mt-1 text-xs text-slate-600">No one assigned to this team yet.</p>
                      ) : (
                        <ul className="mt-2 space-y-1.5 text-sm text-slate-300">
                          {members.map((m) => {
                            const mgr = m.manager_id
                              ? employees.find((x) => x.id === m.manager_id)
                              : undefined
                            const isLead = m.id === team.team_lead_id
                            return (
                              <li key={m.id} className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                                <span className="text-white">{m.full_name}</span>
                                <span className="text-xs capitalize text-slate-500">({roleLabel(m.role)})</span>
                                {isLead && (
                                  <span className="rounded bg-indigo-500/20 px-1.5 py-0 text-[10px] font-medium uppercase tracking-wide text-indigo-300">
                                    Approver
                                  </span>
                                )}
                                {mgr && (
                                  <span className="w-full text-xs text-slate-600 sm:w-auto">
                                    Reports to {mgr.full_name}
                                  </span>
                                )}
                              </li>
                            )
                          })}
                        </ul>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {unassigned.length > 0 && (
        <div className="mt-6 rounded-lg border border-amber-500/25 bg-amber-950/20 p-4">
          <div className="text-xs font-semibold uppercase tracking-wide text-amber-200/90">No team</div>
          <p className="mt-1 text-xs text-slate-500">
            These people are not on any team — assign them in the directory above.
          </p>
          <ul className="mt-3 columns-1 gap-x-8 text-sm text-slate-300 sm:columns-2">
            {unassigned.map((e) => (
              <li key={e.id} className="break-inside-avoid py-0.5">
                {e.full_name}{' '}
                <span className="text-xs capitalize text-slate-600">({roleLabel(e.role)})</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

function TeamRow({
  team,
  employees,
  onSaveLead,
  savingLead,
  onSaveTeamMeta,
  savingTeam,
}: {
  team: Team
  employees: UserPublic[]
  onSaveLead: (leadId: string | null) => void
  savingLead: boolean
  onSaveTeamMeta: (body: { name: string; description: string | null }) => Promise<unknown>
  savingTeam: boolean
}) {
  const [localLead, setLocalLead] = useState(team.team_lead_id ?? '')
  const [editingMeta, setEditingMeta] = useState(false)
  const [nm, setNm] = useState(team.name)
  const [desc, setDesc] = useState(team.description ?? '')

  useEffect(() => {
    setLocalLead(team.team_lead_id ?? '')
    setNm(team.name)
    setDesc(team.description ?? '')
  }, [team])

  return (
    <tr className="border-b border-white/5 last:border-0">
      <td className="py-3 pr-4 align-top">
        {editingMeta ? (
          <input
            value={nm}
            onChange={(e) => setNm(e.target.value)}
            className="w-full min-w-[140px] rounded border border-[var(--ce-border)] bg-[var(--ce-input)] px-2 py-1.5 text-sm text-white"
          />
        ) : (
          <span className="text-white">{team.name}</span>
        )}
      </td>
      <td className="max-w-[220px] py-3 pr-4 align-top">
        {editingMeta ? (
          <input
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder="Optional"
            className="w-full rounded border border-[var(--ce-border)] bg-[var(--ce-input)] px-2 py-1.5 text-xs text-white placeholder:text-slate-600"
          />
        ) : (
          <span className="line-clamp-2 text-slate-400">{team.description ?? '—'}</span>
        )}
      </td>
      <td className="py-3 pr-4 align-top">
        <select
          value={localLead}
          onChange={(e) => setLocalLead(e.target.value)}
          className="max-w-[220px] rounded border border-[var(--ce-border)] bg-[var(--ce-input)] px-2 py-1.5 text-xs text-white"
        >
          <option value="">— Not set —</option>
          {employees.map((u) => (
            <option key={u.id} value={u.id}>
              {u.full_name}
            </option>
          ))}
        </select>
      </td>
      <td className="py-3 align-top">
        <div className="flex flex-col gap-1">
          <button
            type="button"
            disabled={savingLead || localLead === (team.team_lead_id ?? '')}
            onClick={() => onSaveLead(localLead || null)}
            className="rounded bg-white/10 px-2 py-1 text-left text-xs font-medium text-white hover:bg-white/15 disabled:opacity-40"
          >
            Save lead
          </button>
          {editingMeta ? (
            <>
              <button
                type="button"
                disabled={savingTeam || !nm.trim()}
                onClick={() =>
                  void onSaveTeamMeta({
                    name: nm.trim(),
                    description: desc.trim() ? desc.trim() : null,
                  }).then(() => setEditingMeta(false))
                }
                className="rounded bg-indigo-600/40 px-2 py-1 text-left text-xs font-medium text-white hover:bg-indigo-600/55 disabled:opacity-40"
              >
                Save team
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingMeta(false)
                  setNm(team.name)
                  setDesc(team.description ?? '')
                }}
                className="text-left text-xs text-slate-500 hover:text-slate-300"
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setEditingMeta(true)}
              className="text-left text-xs text-indigo-400 hover:text-indigo-300"
            >
              Edit team
            </button>
          )}
        </div>
      </td>
    </tr>
  )
}

function BalanceCell({
  user,
  onSave,
}: {
  user: UserPublic
  onSave: (balance: number) => void
}) {
  const [v, setV] = useState(String(user.leave_balance))
  useEffect(() => {
    setV(String(user.leave_balance))
  }, [user.leave_balance, user.id])
  return (
    <div className="inline-flex flex-col items-end gap-1 sm:flex-row sm:items-center">
      <input
        type="number"
        min={0}
        step={0.5}
        value={v}
        onChange={(e) => setV(e.target.value)}
        aria-label={`Leave quota for ${user.full_name}`}
        title="Leave quota (days)"
        className="w-24 rounded border border-[var(--ce-border)] bg-[var(--ce-input)] px-2 py-1 text-right text-xs text-white tabular-nums"
      />
      <button
        type="button"
        onClick={() => onSave(Number(v))}
        className="rounded bg-white/10 px-2 py-1 text-xs text-white hover:bg-white/15"
      >
        Save
      </button>
    </div>
  )
}
