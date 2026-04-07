export type UserRole =
  | 'platform_admin'
  | 'super_admin'
  | 'hr'
  | 'hr_lead'
  | 'inventory_admin'
  | 'team_lead'
  | 'employee'
export type UserStatus = 'invited' | 'active' | 'suspended'
export type LeaveRequestStatus =
  | 'pending_hr_lead'
  | 'pending_team_lead'
  | 'pending_admin'
  | 'approved'
  | 'rejected'
  | 'cancelled'

export interface UserPublic {
  id: string
  email: string
  full_name: string
  role: UserRole
  status: UserStatus
  company_id: string | null
  team_id: string | null
  manager_id: string | null
  leave_balance: number
}

export interface Company {
  id: string
  name: string
  slug: string
  require_team_lead_approval: boolean
  require_admin_approval: boolean
  created_at: string
}

/** Leave approval flags for the signed-in HR's company (from GET /api/v1/hr/company-workflow). */
export interface CompanyWorkflow {
  require_team_lead_approval: boolean
  require_admin_approval: boolean
}

export interface TokenResponse {
  access_token: string
  refresh_token: string
  token_type: string
  expires_in: number
  user: UserPublic
}

export interface LeaveType {
  id: string
  name: string
  code: string
  color: string | null
  is_paid: boolean
  deducts_balance: boolean
}

export interface LeaveRequest {
  id: string
  employee_id: string
  leave_type_id: string
  leave_type_name: string
  start_date: string
  end_date: string
  total_days: number
  reason: string | null
  status: LeaveRequestStatus
  team_lead_id?: string | null
  team_lead_action_at: string | null
  team_lead_comment: string | null
  admin_id?: string | null
  admin_action_at: string | null
  admin_comment: string | null
  created_at: string
  employee_name: string | null
}

export interface PublicHoliday {
  id: string
  name: string
  holiday_date: string
  holiday_type: string
}

export interface CalendarLeaveBlock {
  id: string
  employee_id: string
  employee_name: string
  leave_type_name: string
  start_date: string
  end_date: string
  status: LeaveRequestStatus
  color: string | null
}

export interface CalendarResponse {
  holidays: PublicHoliday[]
  leaves: CalendarLeaveBlock[]
}

export interface Team {
  id: string
  name: string
  description: string | null
  team_lead_id: string | null
}

export type InventoryAssignmentStatus = 'pending' | 'accepted' | 'rejected'

export interface ActiveAssignmentBrief {
  id: string
  status: InventoryAssignmentStatus
  assigned_to_id: string | null
  assignee_name: string | null
}

export interface InventoryItem {
  id: string
  sku: string | null
  barcode: string | null
  name: string
  item_type: string | null
  description: string | null
  created_at: string
  active_assignment: ActiveAssignmentBrief | null
}

export interface InventoryAssignment {
  id: string
  item_id: string
  item_name: string
  assigned_by_id: string | null
  assigned_to_id: string | null
  assignee_name: string | null
  assigner_name: string | null
  status: InventoryAssignmentStatus
  created_at: string
}

export type InventoryTicketStatus = 'pending' | 'fulfilled' | 'rejected'

export interface InventoryTicket {
  id: string
  title: string
  description: string | null
  status: InventoryTicketStatus
  requester_id: string
  requester_name: string | null
  fulfilled_item_id: string | null
  fulfilled_item_name: string | null
  resolved_by_id: string | null
  resolver_name: string | null
  created_at: string
  resolved_at: string | null
}
