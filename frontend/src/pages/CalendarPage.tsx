import { useQuery } from '@tanstack/react-query'
import { endOfMonth, format, startOfMonth } from 'date-fns'
import { useMemo, useState } from 'react'

import { leave } from '../api/endpoints'

export function CalendarPage() {
  const [cursor, setCursor] = useState(() => new Date())
  const [scope, setScope] = useState<'mine' | 'team' | 'company'>('company')

  const { startStr, endStr } = useMemo(() => {
    const s = startOfMonth(cursor)
    const e = endOfMonth(cursor)
    return { startStr: format(s, 'yyyy-MM-dd'), endStr: format(e, 'yyyy-MM-dd') }
  }, [cursor])

  const { data, isLoading } = useQuery({
    queryKey: ['calendar', startStr, endStr, scope],
    queryFn: () => leave.calendar(startStr, endStr, scope),
  })

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-white">Calendar</h1>
          <p className="mt-1 text-slate-400">
            {format(startOfMonth(cursor), 'MMMM yyyy')} — holidays and leave overlap this month.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setCursor((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1))
            }
            className="rounded-lg border border-[var(--ce-border)] px-3 py-1.5 text-sm text-slate-300 hover:bg-[var(--ce-subtle-hover)]"
          >
            Prev
          </button>
          <button
            type="button"
            onClick={() =>
              setCursor((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1))
            }
            className="rounded-lg border border-[var(--ce-border)] px-3 py-1.5 text-sm text-slate-300 hover:bg-[var(--ce-subtle-hover)]"
          >
            Next
          </button>
          <select
            value={scope}
            onChange={(e) => setScope(e.target.value as typeof scope)}
            className="rounded-lg border border-[var(--ce-border)] bg-[var(--ce-card)] px-3 py-1.5 text-sm text-white"
          >
            <option value="company">Company</option>
            <option value="team">My team</option>
            <option value="mine">Only me</option>
          </select>
        </div>
      </div>

      {isLoading && <p className="mt-8 text-slate-500">Loading…</p>}

      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <section>
          <h2 className="text-sm font-medium uppercase tracking-wide text-slate-500">
            Public holidays
          </h2>
          <ul className="mt-3 space-y-2">
            {data?.holidays.length === 0 && (
              <li className="text-sm text-slate-500">None this month.</li>
            )}
            {data?.holidays.map((h) => (
              <li
                key={h.id}
                className="rounded-lg border border-indigo-500/20 bg-indigo-500/5 px-3 py-2 text-sm"
              >
                <span className="text-white">{h.name}</span>
                <span className="ml-2 text-slate-500">{h.holiday_date}</span>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2 className="text-sm font-medium uppercase tracking-wide text-slate-500">Leave</h2>
          <ul className="mt-3 space-y-2">
            {data?.leaves.length === 0 && (
              <li className="text-sm text-slate-500">No leave in range.</li>
            )}
            {data?.leaves.map((x) => (
              <li
                key={x.id}
                className="rounded-lg border border-[var(--ce-border)] bg-[var(--ce-card)] px-3 py-2 text-sm"
              >
                <div className="font-medium text-white">{x.employee_name}</div>
                <div className="text-slate-400">
                  {x.leave_type_name} · {x.start_date} → {x.end_date}{' '}
                  <span className="text-slate-600">({x.status})</span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  )
}
