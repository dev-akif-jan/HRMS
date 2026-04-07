import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Calendar } from 'lucide-react'
import { useState } from 'react'

import { leave } from '../api/endpoints'

export function HolidaysPage() {
  const qc = useQueryClient()
  const { data } = useQuery({ queryKey: ['holidays'], queryFn: leave.holidays })
  const [name, setName] = useState('')
  const [date, setDate] = useState('')
  const [err, setErr] = useState<string | null>(null)

  const createMut = useMutation({
    mutationFn: () =>
      leave.createHoliday({
        name,
        holiday_date: date,
        holiday_type: 'national',
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['holidays'] })
      void qc.invalidateQueries({ queryKey: ['calendar'] })
      setName('')
      setDate('')
      setErr(null)
    },
    onError: (e: Error) => setErr(e.message),
  })

  const delMut = useMutation({
    mutationFn: (id: string) => leave.deleteHoliday(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['holidays'] })
      void qc.invalidateQueries({ queryKey: ['calendar'] })
    },
  })

  return (
    <div>
      <h1 className="text-2xl font-semibold text-white">Public holidays</h1>
      <p className="mt-1 text-slate-400">Admin — add dates for the company calendar.</p>

      <form
        className="mt-8 max-w-xl space-y-4 rounded-xl border border-[var(--ce-border)] bg-[var(--ce-card)] p-6"
        onSubmit={(e) => {
          e.preventDefault()
          if (!name.trim() || !date) return
          createMut.mutate()
        }}
      >
        <label className="block text-xs text-slate-500">
          <span className="font-medium text-slate-400">Holiday name</span>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. New Year's Day"
            className="mt-1 w-full rounded-lg border border-[var(--ce-border)] bg-[var(--ce-input)] px-3 py-2 text-sm text-white placeholder:text-slate-600"
          />
        </label>
        <label className="block text-xs text-slate-500">
          <span className="mb-1 flex items-center gap-1.5 font-medium text-slate-400">
            <Calendar className="h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden />
            Date
          </span>
          <input
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="mt-1 w-full max-w-xs cursor-pointer rounded-lg border border-[var(--ce-border)] bg-[var(--ce-input)] px-3 py-2 text-sm text-white"
          />
        </label>
        <div>
          <button
            type="submit"
            disabled={createMut.isPending}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            {createMut.isPending ? 'Adding…' : 'Add holiday'}
          </button>
        </div>
      </form>
      {err && <p className="mt-2 text-sm text-red-400">{err}</p>}

      <ul className="mt-8 max-w-xl space-y-2">
        {data?.map((h) => (
          <li
            key={h.id}
            className="flex items-center justify-between rounded-lg border border-[var(--ce-border)] px-3 py-2"
          >
            <span>
              <span className="text-white">{h.name}</span>
              <span className="ml-2 text-slate-500">{h.holiday_date}</span>
            </span>
            <button
              type="button"
              onClick={() => delMut.mutate(h.id)}
              className="text-xs text-red-400 hover:underline"
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
