import { apiFetch } from './client'
import type {
  CalendarResponse,
  Company,
  CompanyWorkflow,
  InventoryAssignment,
  InventoryItem,
  InventoryTicket,
  LeaveRequest,
  LeaveType,
  PublicHoliday,
  Team,
  UserPublic,
} from './types'

export const auth = {
  me: () => apiFetch<UserPublic>('/api/v1/auth/me'),
}

export const platform = {
  companies: () => apiFetch<Company[]>('/api/v1/platform/companies'),
}

export const hr = {
  companyWorkflow: () => apiFetch<CompanyWorkflow>('/api/v1/hr/company-workflow'),
  employees: () => apiFetch<UserPublic[]>('/api/v1/hr/employees'),
  createEmployee: (body: {
    email: string
    password: string
    full_name: string
    role: 'employee' | 'team_lead' | 'hr' | 'hr_lead' | 'inventory_admin' | 'super_admin'
    team_id?: string | null
    leave_balance?: number
  }) =>
    apiFetch<UserPublic>('/api/v1/hr/employees', {
      method: 'POST',
      body: JSON.stringify({
        ...body,
        team_id: body.team_id || null,
      }),
    }),
  assignTeam: (userId: string, teamId: string | null) =>
    apiFetch<UserPublic>(`/api/v1/hr/employees/${userId}/team`, {
      method: 'PATCH',
      body: JSON.stringify({ team_id: teamId }),
    }),
  setLeaveBalance: (userId: string, leaveBalance: number) =>
    apiFetch<UserPublic>(`/api/v1/hr/employees/${userId}/leave-balance`, {
      method: 'PATCH',
      body: JSON.stringify({ leave_balance: leaveBalance }),
    }),
  createTeam: (body: { name: string; description?: string | null }) =>
    apiFetch<Team>('/api/v1/hr/teams', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateTeam: (teamId: string, body: { name?: string; description?: string | null }) =>
    apiFetch<Team>(`/api/v1/hr/teams/${teamId}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  setTeamLead: (teamId: string, teamLeadId: string | null) =>
    apiFetch<Team>(`/api/v1/hr/teams/${teamId}/lead`, {
      method: 'PATCH',
      body: JSON.stringify({ team_lead_id: teamLeadId }),
    }),
}

export const users = {
  teams: () => apiFetch<Team[]>('/api/v1/users/teams'),
  directory: () => apiFetch<UserPublic[]>('/api/v1/users/directory'),
}

export const leave = {
  types: () => apiFetch<LeaveType[]>('/api/v1/leave/types'),
  mine: () => apiFetch<LeaveRequest[]>('/api/v1/leave/requests/mine'),
  create: (body: {
    leave_type_id: string
    start_date: string
    end_date: string
    reason?: string | null
    /** Same calendar day only: true = 0.5 day */
    is_half_day?: boolean
  }) =>
    apiFetch<LeaveRequest>('/api/v1/leave/requests', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  pending: () => apiFetch<LeaveRequest[]>('/api/v1/leave/pending'),
  /** Leave requests where you recorded a team-stage or final HR decision */
  myApprovalHistory: () => apiFetch<LeaveRequest[]>('/api/v1/leave/approvals/history'),
  decide: (id: string, approve: boolean, comment?: string | null) =>
    apiFetch<LeaveRequest>(`/api/v1/leave/requests/${id}/decision`, {
      method: 'POST',
      body: JSON.stringify({ approve, comment: comment ?? null }),
    }),
  calendar: (start: string, end: string, scope: 'mine' | 'team' | 'company') => {
    const q = new URLSearchParams({ start, end, scope })
    return apiFetch<CalendarResponse>(`/api/v1/leave/calendar?${q.toString()}`)
  },
  holidays: () => apiFetch<PublicHoliday[]>('/api/v1/leave/holidays'),
  createHoliday: (body: { name: string; holiday_date: string; holiday_type: string }) =>
    apiFetch<PublicHoliday>('/api/v1/leave/holidays', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  deleteHoliday: (id: string) =>
    apiFetch<{ status: string }>(`/api/v1/leave/holidays/${id}`, { method: 'DELETE' }),
}

export const inventory = {
  items: () => apiFetch<InventoryItem[]>('/api/v1/inventory/items'),
  createItem: (body: {
    name: string
    sku?: string | null
    barcode?: string | null
    item_type?: string | null
    description?: string | null
  }) =>
    apiFetch<InventoryItem>('/api/v1/inventory/items', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateItem: (
    id: string,
    body: {
      name?: string
      sku?: string | null
      barcode?: string | null
      item_type?: string | null
      description?: string | null
    },
  ) =>
    apiFetch<InventoryItem>(`/api/v1/inventory/items/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  deleteItem: (id: string) =>
    apiFetch<{ status: string }>(`/api/v1/inventory/items/${id}`, { method: 'DELETE' }),
  assign: (itemId: string, assignedToId: string) =>
    apiFetch<InventoryAssignment>(`/api/v1/inventory/items/${itemId}/assignments`, {
      method: 'POST',
      body: JSON.stringify({ assigned_to_id: assignedToId }),
    }),
  deleteAssignment: (assignmentId: string) =>
    apiFetch<{ status: string }>(`/api/v1/inventory/assignments/${assignmentId}`, {
      method: 'DELETE',
    }),
  assignmentsMine: () =>
    apiFetch<InventoryAssignment[]>('/api/v1/inventory/assignments/mine'),
  assignmentsAll: () => apiFetch<InventoryAssignment[]>('/api/v1/inventory/assignments'),
  decideAssignment: (assignmentId: string, accept: boolean) =>
    apiFetch<InventoryAssignment>(`/api/v1/inventory/assignments/${assignmentId}/decision`, {
      method: 'POST',
      body: JSON.stringify({ accept }),
    }),
  ticketsMine: () => apiFetch<InventoryTicket[]>('/api/v1/inventory/tickets/mine'),
  ticketsAll: () => apiFetch<InventoryTicket[]>('/api/v1/inventory/tickets'),
  createTicket: (body: { title: string; description?: string | null }) =>
    apiFetch<InventoryTicket>('/api/v1/inventory/tickets', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateTicket: (
    id: string,
    body: { status: 'rejected' } | { status: 'fulfilled'; fulfilled_item_id: string },
  ) =>
    apiFetch<InventoryTicket>(`/api/v1/inventory/tickets/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  regenerateBarcode: (itemId: string) =>
    apiFetch<InventoryItem>(`/api/v1/inventory/items/${itemId}/barcode/regenerate`, {
      method: 'POST',
    }),
}
