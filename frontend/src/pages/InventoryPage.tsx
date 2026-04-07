import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Ticket, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

import { inventory, users } from '../api/endpoints'
import type { InventoryItem, InventoryTicket } from '../api/types'
import { apiUrl, useAuthStore } from '../stores/authStore'
import { useThemeStore } from '../stores/themeStore'

function statusLabel(a: InventoryItem['active_assignment']): string {
  if (!a) return 'Available'
  if (a.status === 'pending') return `Pending → ${a.assignee_name ?? 'user'}`
  if (a.status === 'accepted') return `Checked out → ${a.assignee_name ?? 'user'}`
  return a.status
}

function normField(v: string | null | undefined) {
  return (v ?? '').trim()
}

function BarcodeThumb({ itemId }: { itemId: string }) {
  const token = useAuthStore((s) => s.accessToken)
  const theme = useThemeStore((s) => s.theme)
  const [src, setSrc] = useState<string | null>(null)

  useEffect(() => {
    if (!token) return
    let objectUrl: string | null = null
    ;(async () => {
      const res = await fetch(apiUrl(`/api/v1/inventory/items/${itemId}/barcode.svg`), {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) return
      const blob = await res.blob()
      objectUrl = URL.createObjectURL(blob)
      setSrc(objectUrl)
    })()
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [itemId, token])

  if (!src) return <span className="text-xs text-slate-600">…</span>
  return (
    <img
      src={src}
      alt=""
      className={`h-10 max-w-[140px] opacity-90 ${theme === 'dark' ? 'invert' : ''}`}
    />
  )
}

export function InventoryPage() {
  const qc = useQueryClient()
  const user = useAuthStore((s) => s.user)
  const isManager = user?.role === 'inventory_admin' || user?.role === 'super_admin'

  const { data: items, isLoading: loadingItems } = useQuery({
    queryKey: ['inventory-items'],
    queryFn: inventory.items,
  })
  const { data: mine } = useQuery({
    queryKey: ['inventory-mine'],
    queryFn: inventory.assignmentsMine,
  })
  const { data: ticketsMine } = useQuery({
    queryKey: ['inventory-tickets-mine'],
    queryFn: inventory.ticketsMine,
  })
  const { data: allAssignments } = useQuery({
    queryKey: ['inventory-assignments-all'],
    queryFn: inventory.assignmentsAll,
    enabled: isManager,
  })
  const { data: allTickets } = useQuery({
    queryKey: ['inventory-tickets-all'],
    queryFn: inventory.ticketsAll,
    enabled: isManager,
  })
  const { data: employees } = useQuery({
    queryKey: ['users-directory'],
    queryFn: users.directory,
    enabled: isManager,
  })

  const [name, setName] = useState('')
  const [sku, setSku] = useState('')
  const [barcode, setBarcode] = useState('')
  const [itemType, setItemType] = useState('')
  const [description, setDescription] = useState('')
  const [editing, setEditing] = useState<InventoryItem | null>(null)
  const [formErr, setFormErr] = useState<string | null>(null)
  const [assignItemId, setAssignItemId] = useState<string | null>(null)
  const [assignToId, setAssignToId] = useState('')

  const [ticketTitle, setTicketTitle] = useState('')
  const [ticketDesc, setTicketDesc] = useState('')
  const [ticketErr, setTicketErr] = useState<string | null>(null)
  const [ticketModalOpen, setTicketModalOpen] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)

  const [fulfillTicket, setFulfillTicket] = useState<InventoryTicket | null>(null)
  const [fulfillItemId, setFulfillItemId] = useState('')

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ['inventory-items'] })
    void qc.invalidateQueries({ queryKey: ['inventory-mine'] })
    void qc.invalidateQueries({ queryKey: ['inventory-assignments-all'] })
    void qc.invalidateQueries({ queryKey: ['inventory-tickets-mine'] })
    void qc.invalidateQueries({ queryKey: ['inventory-tickets-all'] })
  }

  const createMut = useMutation({
    mutationFn: () =>
      inventory.createItem({
        name: name.trim(),
        sku: sku.trim() || null,
        barcode: barcode.trim() || null,
        item_type: itemType.trim() || null,
        description: description.trim() || null,
      }),
    onSuccess: () => {
      invalidate()
      setName('')
      setSku('')
      setBarcode('')
      setItemType('')
      setDescription('')
      setFormErr(null)
      setFeedback('Item added to catalog.')
    },
    onError: (e: Error) => setFormErr(e.message),
  })

  const updateMut = useMutation({
    mutationFn: () => {
      if (!editing) throw new Error('No item')
      return inventory.updateItem(editing.id, {
        name: name.trim(),
        sku: sku.trim() || null,
        barcode: barcode.trim() || null,
        item_type: itemType.trim() || null,
        description: description.trim() || null,
      })
    },
    onSuccess: () => {
      invalidate()
      setEditing(null)
      setName('')
      setSku('')
      setBarcode('')
      setItemType('')
      setDescription('')
      setFormErr(null)
      setFeedback('Item saved.')
    },
    onError: (e: Error) => setFormErr(e.message),
  })

  const deleteMut = useMutation({
    mutationFn: (id: string) => inventory.deleteItem(id),
    onSuccess: () => invalidate(),
  })

  const assignMut = useMutation({
    mutationFn: ({ itemId, toId }: { itemId: string; toId: string }) =>
      inventory.assign(itemId, toId),
    onSuccess: () => {
      invalidate()
      setAssignItemId(null)
      setAssignToId('')
    },
  })

  const removeAssignMut = useMutation({
    mutationFn: (id: string) => inventory.deleteAssignment(id),
    onSuccess: () => invalidate(),
  })

  const decideMut = useMutation({
    mutationFn: ({ id, accept }: { id: string; accept: boolean }) =>
      inventory.decideAssignment(id, accept),
    onSuccess: () => invalidate(),
  })

  const regenerateMut = useMutation({
    mutationFn: (id: string) => inventory.regenerateBarcode(id),
    onSuccess: () => {
      invalidate()
      setFeedback('Barcode regenerated.')
    },
  })

  const createTicketMut = useMutation({
    mutationFn: () =>
      inventory.createTicket({
        title: ticketTitle.trim(),
        description: ticketDesc.trim() || null,
      }),
    onSuccess: () => {
      invalidate()
      setTicketTitle('')
      setTicketDesc('')
      setTicketErr(null)
      setTicketModalOpen(false)
      setFeedback('Ticket submitted successfully.')
    },
    onError: (e: Error) => setTicketErr(e.message),
  })

  const patchTicketMut = useMutation({
    mutationFn: (args: { id: string; status: 'rejected' } | { id: string; status: 'fulfilled'; itemId: string }) =>
      args.status === 'rejected'
        ? inventory.updateTicket(args.id, { status: 'rejected' })
        : inventory.updateTicket(args.id, { status: 'fulfilled', fulfilled_item_id: args.itemId }),
    onSuccess: () => {
      invalidate()
      setFulfillTicket(null)
      setFulfillItemId('')
    },
  })

  const pendingForMe = mine?.filter((a) => a.status === 'pending') ?? []

  const itemFormDirty = useMemo(() => {
    if (!editing) return true
    return (
      normField(name) !== normField(editing.name) ||
      normField(sku) !== normField(editing.sku) ||
      normField(barcode) !== normField(editing.barcode) ||
      normField(itemType) !== normField(editing.item_type) ||
      normField(description) !== normField(editing.description)
    )
  }, [editing, name, sku, barcode, itemType, description])

  useEffect(() => {
    if (!feedback) return
    const t = window.setTimeout(() => setFeedback(null), 4500)
    return () => window.clearTimeout(t)
  }, [feedback])

  useEffect(() => {
    if (!ticketModalOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setTicketModalOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [ticketModalOpen])

  function startEdit(it: InventoryItem) {
    setEditing(it)
    setName(it.name)
    setSku(it.sku ?? '')
    setBarcode(it.barcode ?? '')
    setItemType(it.item_type ?? '')
    setDescription(it.description ?? '')
    setFormErr(null)
  }

  function cancelEdit() {
    setEditing(null)
    setName('')
    setSku('')
    setBarcode('')
    setItemType('')
    setDescription('')
    setFormErr(null)
  }

  return (
    <div className="max-w-5xl space-y-10">
      <div>
        <h1 className="text-2xl font-semibold text-white">Inventory</h1>
        <p className="mt-1 text-slate-400">
          Same platform as <strong className="text-slate-300">leave &amp; holidays</strong> — request
          equipment with a ticket, then inventory admins add catalog lines, print barcodes, and assign assets.
        </p>
        {feedback && (
          <div
            className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-emerald-500/30 bg-emerald-950/40 px-4 py-3 text-sm text-emerald-100"
            role="status"
          >
            <span>{feedback}</span>
            <button
              type="button"
              className="shrink-0 text-emerald-300/80 hover:text-emerald-200"
              aria-label="Dismiss"
              onClick={() => setFeedback(null)}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      <section className="rounded-xl border border-[var(--ce-border)] bg-[var(--ce-card)] p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-white">Request equipment</h2>
            <p className="mt-1 max-w-xl text-sm text-slate-500">
              Open a ticket for what you need. An inventory admin adds catalog lines, generates barcodes, and can assign
              assets to you.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setTicketErr(null)
              setTicketModalOpen(true)
            }}
            className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm shadow-indigo-900/30 hover:bg-indigo-500"
          >
            <Ticket className="h-4 w-4" aria-hidden />
            New ticket
          </button>
        </div>

        {ticketsMine && ticketsMine.length > 0 && (
          <div className="mt-6 border-t border-[var(--ce-border)] pt-4">
            <div className="text-xs font-medium uppercase tracking-wide text-slate-500">My tickets</div>
            <ul className="mt-2 space-y-2 text-sm">
              {ticketsMine.map((t) => (
                <li key={t.id} className="flex flex-wrap justify-between gap-2 text-slate-300">
                  <span className="text-white">{t.title}</span>
                  <span className="capitalize text-slate-500">{t.status}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {pendingForMe.length > 0 && (
        <section className="rounded-xl border border-amber-500/20 bg-amber-950/20 p-6">
          <h2 className="text-lg font-semibold text-amber-100">Awaiting your confirmation</h2>
          <p className="mt-1 text-sm text-amber-200/70">
            An admin assigned these items to you. Accept to check them out, or reject if incorrect.
          </p>
          <ul className="mt-4 space-y-3">
            {pendingForMe.map((a) => (
              <li
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--ce-border)] bg-[var(--ce-card)] px-4 py-3"
              >
                <div>
                  <div className="font-medium text-white">{a.item_name}</div>
                  <div className="text-xs text-slate-500">
                    From {a.assigner_name ?? 'Admin'} · {new Date(a.created_at).toLocaleString()}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => decideMut.mutate({ id: a.id, accept: true })}
                    disabled={decideMut.isPending}
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    onClick={() => decideMut.mutate({ id: a.id, accept: false })}
                    disabled={decideMut.isPending}
                    className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-sm text-slate-200 hover:bg-white/10 disabled:opacity-50"
                  >
                    Reject
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {isManager && allTickets && allTickets.some((t) => t.status === 'pending') && (
        <section className="rounded-xl border border-cyan-500/20 bg-cyan-950/20 p-6">
          <h2 className="text-lg font-semibold text-cyan-100">Ticket queue</h2>
          <div className="mt-4 space-y-3">
            {allTickets
              .filter((t) => t.status === 'pending')
              .map((t) => (
                <div
                  key={t.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--ce-border)] bg-[var(--ce-card)] px-4 py-3"
                >
                  <div>
                    <div className="font-medium text-white">{t.title}</div>
                    <div className="text-xs text-slate-500">
                      {t.requester_name ?? 'User'} · {t.description || '—'}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => patchTicketMut.mutate({ id: t.id, status: 'rejected' })}
                      disabled={patchTicketMut.isPending}
                      className="rounded border border-[var(--ce-border)] px-2 py-1 text-xs text-slate-300"
                    >
                      Reject
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFulfillTicket(t)
                        setFulfillItemId('')
                      }}
                      className="rounded bg-cyan-600 px-2 py-1 text-xs font-medium text-white hover:bg-cyan-500"
                    >
                      Fulfill with item…
                    </button>
                  </div>
                </div>
              ))}
          </div>
        </section>
      )}

      {isManager && (
        <section className="rounded-xl border border-[var(--ce-border)] bg-[var(--ce-card)] p-6">
          <h2 className="text-lg font-semibold text-white">{editing ? 'Edit item' : 'Add item'}</h2>
          <p className="mt-1 text-xs text-slate-500">
            Barcode is generated automatically if left empty. Use “Regenerate” on a row to get a new code and
            label image.
          </p>
          <form
            className="mt-4 grid gap-3 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault()
              if (editing) updateMut.mutate()
              else createMut.mutate()
            }}
          >
            <label className="sm:col-span-2">
              <span className="text-xs text-slate-500">Name</span>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--ce-border)] bg-[var(--ce-input)] px-3 py-2 text-sm text-white"
              />
            </label>
            <label>
              <span className="text-xs text-slate-500">SKU</span>
              <input
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--ce-border)] bg-[var(--ce-input)] px-3 py-2 text-sm text-white"
              />
            </label>
            <label>
              <span className="text-xs text-slate-500">Barcode (optional)</span>
              <input
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                placeholder="Auto if empty"
                className="mt-1 w-full rounded-lg border border-[var(--ce-border)] bg-[var(--ce-input)] px-3 py-2 text-sm text-white placeholder:text-slate-600"
              />
            </label>
            <label>
              <span className="text-xs text-slate-500">Type</span>
              <input
                value={itemType}
                onChange={(e) => setItemType(e.target.value)}
                placeholder="e.g. Laptop, Monitor"
                className="mt-1 w-full rounded-lg border border-[var(--ce-border)] bg-[var(--ce-input)] px-3 py-2 text-sm text-white placeholder:text-slate-600"
              />
            </label>
            <label className="sm:col-span-2">
              <span className="text-xs text-slate-500">Description</span>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
                className="mt-1 w-full rounded-lg border border-[var(--ce-border)] bg-[var(--ce-input)] px-3 py-2 text-sm text-white"
              />
            </label>
            <div className="flex flex-wrap gap-2 sm:col-span-2">
              <button
                type="submit"
                disabled={
                  createMut.isPending ||
                  updateMut.isPending ||
                  (editing ? !itemFormDirty : !name.trim())
                }
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {editing ? 'Save changes' : 'Add to catalog'}
              </button>
              {editing && (
                <button
                  type="button"
                  onClick={() => cancelEdit()}
                  className="rounded-lg border border-[var(--ce-border)] px-4 py-2 text-sm text-slate-300 hover:bg-[var(--ce-subtle-hover)]"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
          {formErr && <p className="mt-2 text-sm text-rose-400">{formErr}</p>}
        </section>
      )}

      {isManager && allAssignments && allAssignments.length > 0 && (
        <section>
          <h2 className="text-lg font-semibold text-white">All assignments</h2>
          <div className="mt-3 overflow-x-auto rounded-xl border border-[var(--ce-border)] bg-[var(--ce-card)]">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-[var(--ce-border)] text-slate-500">
                <tr>
                  <th className="px-4 py-2 font-medium">Item</th>
                  <th className="px-4 py-2 font-medium">Assignee</th>
                  <th className="px-4 py-2 font-medium">Status</th>
                  <th className="px-4 py-2 font-medium" />
                </tr>
              </thead>
              <tbody>
                {allAssignments.map((a) => (
                  <tr key={a.id} className="border-b border-white/5 last:border-0">
                    <td className="px-4 py-2 text-white">{a.item_name}</td>
                    <td className="px-4 py-2 text-slate-400">{a.assignee_name ?? '—'}</td>
                    <td className="px-4 py-2 capitalize text-slate-400">{a.status}</td>
                    <td className="px-4 py-2 text-right">
                      {(a.status === 'pending' || a.status === 'accepted') && (
                        <button
                          type="button"
                          onClick={() => removeAssignMut.mutate(a.id)}
                          disabled={removeAssignMut.isPending}
                          className="text-xs text-rose-400 hover:text-rose-300"
                        >
                          Remove / return
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section>
        <h2 className="text-lg font-semibold text-white">Catalog</h2>
        <div className="mt-3 overflow-x-auto rounded-xl border border-[var(--ce-border)] bg-[var(--ce-card)]">
          {loadingItems && <div className="p-6 text-slate-400">Loading…</div>}
          {items && (
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="border-b border-[var(--ce-border)] bg-[var(--ce-table-head)] text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Name</th>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium">SKU</th>
                  <th className="px-4 py-3 font-medium">Barcode</th>
                  <th className="px-4 py-3 font-medium">Label</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  {isManager && <th className="px-4 py-3 font-medium text-right">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {items.map((it) => (
                  <tr key={it.id} className="border-b border-white/5 last:border-0">
                    <td className="px-4 py-3">
                      <div className="font-medium text-white">{it.name}</div>
                      {it.description && (
                        <div className="mt-0.5 line-clamp-2 text-xs text-slate-500">{it.description}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-400">{it.item_type ?? '—'}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">{it.sku ?? '—'}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-400">{it.barcode ?? '—'}</td>
                    <td className="px-4 py-3">
                      <BarcodeThumb key={`${it.id}-${it.barcode ?? ''}`} itemId={it.id} />
                    </td>
                    <td className="px-4 py-3 text-slate-400">{statusLabel(it.active_assignment)}</td>
                    {isManager && (
                      <td className="px-4 py-3 text-right">
                        <div className="flex flex-wrap justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => regenerateMut.mutate(it.id)}
                            disabled={regenerateMut.isPending}
                            className="text-xs text-slate-400 hover:text-white"
                          >
                            Regenerate code
                          </button>
                          <button
                            type="button"
                            onClick={() => startEdit(it)}
                            className="text-xs text-indigo-400 hover:text-indigo-300"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteMut.mutate(it.id)}
                            disabled={deleteMut.isPending}
                            className="text-xs text-rose-400 hover:text-rose-300"
                          >
                            Delete
                          </button>
                          {!it.active_assignment && (
                            <button
                              type="button"
                              onClick={() => {
                                setAssignItemId(it.id)
                                setAssignToId('')
                              }}
                              className="text-xs text-emerald-400 hover:text-emerald-300"
                            >
                              Assign
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {items?.length === 0 && (
            <div className="p-8 text-center text-slate-500">
              No items yet.{isManager && ' Add your first asset above.'}
            </div>
          )}
        </div>
      </section>

      {isManager && assignItemId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-xl border border-[var(--ce-border)] bg-[var(--ce-modal)] p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-white">Assign item</h3>
            <p className="mt-1 text-sm text-slate-500">Choose a colleague. They must accept the assignment.</p>
            <label className="mt-4 block">
              <span className="text-xs text-slate-500">Assign to</span>
              <select
                value={assignToId}
                onChange={(e) => setAssignToId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--ce-border)] bg-[var(--ce-input)] px-3 py-2 text-sm text-white"
              >
                <option value="">— Select —</option>
                {employees?.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.full_name} ({e.email})
                  </option>
                ))}
              </select>
            </label>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setAssignItemId(null)
                  setAssignToId('')
                }}
                className="rounded-lg border border-[var(--ce-border)] px-4 py-2 text-sm text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!assignItemId || !assignToId || assignMut.isPending}
                onClick={() => {
                  if (assignItemId && assignToId) {
                    assignMut.mutate({ itemId: assignItemId, toId: assignToId })
                  }
                }}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
              >
                Send assignment
              </button>
            </div>
          </div>
        </div>
      )}

      {ticketModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="presentation"
          onClick={() => setTicketModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="inv-ticket-modal-title"
            className="w-full max-w-md rounded-xl border border-[var(--ce-border)] bg-[var(--ce-modal)] p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="inv-ticket-modal-title" className="text-lg font-semibold text-white">
                  Request equipment
                </h2>
                <p className="mt-1 text-sm text-slate-500">Describe what you need. An admin will review the ticket.</p>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setTicketModalOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form
              className="mt-6 grid gap-3"
              onSubmit={(e) => {
                e.preventDefault()
                createTicketMut.mutate()
              }}
            >
              <label>
                <span className="text-xs text-slate-500">Title</span>
                <input
                  required
                  value={ticketTitle}
                  onChange={(e) => setTicketTitle(e.target.value)}
                  placeholder="e.g. USB-C dock for desk"
                  className="mt-1 w-full rounded-lg border border-[var(--ce-border)] bg-[var(--ce-input)] px-3 py-2 text-sm text-white placeholder:text-slate-600"
                />
              </label>
              <label>
                <span className="text-xs text-slate-500">Details (optional)</span>
                <textarea
                  value={ticketDesc}
                  onChange={(e) => setTicketDesc(e.target.value)}
                  rows={3}
                  className="mt-1 w-full rounded-lg border border-[var(--ce-border)] bg-[var(--ce-input)] px-3 py-2 text-sm text-white"
                />
              </label>
              {ticketErr && <p className="text-sm text-rose-400">{ticketErr}</p>}
              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setTicketModalOpen(false)}
                  className="rounded-lg border border-[var(--ce-border)] px-4 py-2 text-sm font-medium text-slate-300 hover:bg-[var(--ce-subtle-hover)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createTicketMut.isPending || !ticketTitle.trim()}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  {createTicketMut.isPending ? 'Submitting…' : 'Submit ticket'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isManager && fulfillTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-xl border border-[var(--ce-border)] bg-[var(--ce-modal)] p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-white">Fulfill ticket</h3>
            <p className="mt-1 text-sm text-slate-500">
              Link catalog item <strong className="text-slate-300">{fulfillTicket.title}</strong> to close the
              ticket.
            </p>
            <label className="mt-4 block">
              <span className="text-xs text-slate-500">Catalog item</span>
              <select
                value={fulfillItemId}
                onChange={(e) => setFulfillItemId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--ce-border)] bg-[var(--ce-input)] px-3 py-2 text-sm text-white"
              >
                <option value="">— Select —</option>
                {items?.map((it) => (
                  <option key={it.id} value={it.id}>
                    {it.name} ({it.barcode ?? 'no code'})
                  </option>
                ))}
              </select>
            </label>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setFulfillTicket(null)
                  setFulfillItemId('')
                }}
                className="rounded-lg border border-[var(--ce-border)] px-4 py-2 text-sm text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!fulfillItemId || patchTicketMut.isPending}
                onClick={() => {
                  if (fulfillTicket && fulfillItemId) {
                    patchTicketMut.mutate({
                      id: fulfillTicket.id,
                      status: 'fulfilled',
                      itemId: fulfillItemId,
                    })
                  }
                }}
                className="rounded-lg bg-cyan-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
              >
                Mark fulfilled
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
