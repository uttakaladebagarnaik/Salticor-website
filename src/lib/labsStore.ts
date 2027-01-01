export type LeadStage =
  | 'new_inquiry'
  | 'contacted'
  | 'requirement_discussion'
  | 'qualified'
  | 'proposal_preparation'
  | 'proposal_sent'
  | 'negotiation'
  | 'won'
  | 'lost'
  | 'on_hold'

export const LEAD_STAGES: Array<{ id: LeadStage; label: string }> = [
  { id: 'new_inquiry', label: 'New Inquiry' },
  { id: 'contacted', label: 'Contacted' },
  { id: 'requirement_discussion', label: 'Requirement Discussion' },
  { id: 'qualified', label: 'Qualified' },
  { id: 'proposal_preparation', label: 'Proposal Preparation' },
  { id: 'proposal_sent', label: 'Proposal Sent' },
  { id: 'negotiation', label: 'Negotiation' },
  { id: 'won', label: 'Won' },
  { id: 'lost', label: 'Lost' },
  { id: 'on_hold', label: 'On Hold' },
]

export type ProjectStage =
  | 'requirements'
  | 'planning'
  | 'ui_ux_design'
  | 'development'
  | 'internal_qa'
  | 'client_review'
  | 'revisions'
  | 'deployment'
  | 'handover'
  | 'maintenance'

export const PROJECT_STAGES: Array<{ id: ProjectStage; label: string }> = [
  { id: 'requirements', label: 'Requirements' },
  { id: 'planning', label: 'Planning' },
  { id: 'ui_ux_design', label: 'UI/UX Design' },
  { id: 'development', label: 'Development' },
  { id: 'internal_qa', label: 'Internal QA' },
  { id: 'client_review', label: 'Client Review' },
  { id: 'revisions', label: 'Revisions' },
  { id: 'deployment', label: 'Deployment' },
  { id: 'handover', label: 'Handover' },
  { id: 'maintenance', label: 'Maintenance' },
]

export type LabsEnquiry = {
  id: string
  referenceCode: string
  clientName: string
  organization: string
  email: string
  phone: string
  projectType: string
  problemDescription: string
  expectedDeliverables: string
  budgetRange: string
  timeline: string
  referenceLinks: string
  consent: boolean
  stage: LeadStage
  ownerMemberId: string
  followUpDate: string
  nextAction: string
  internalNotes: string
  emailAckStatus: 'pending_config' | 'sent'
  createdAt: number
}

export type LabsQuotation = {
  id: string
  number: string
  enquiryId: string | null
  clientName: string
  projectTitle: string
  scope: string
  deliverables: string
  timeline: string
  amountInr: number
  paymentTerms: string
  revisionLimit: number
  validUntil: string
  exclusions: string
  status: 'draft' | 'approved' | 'sent' | 'accepted' | 'rejected' | 'expired'
  createdAt: number
}

export type LabsProject = {
  id: string
  code: string
  slug: string
  clientName: string
  title: string
  summary: string
  ownerMemberId: string
  stage: ProjectStage
  contractedValueInr: number
  startDate: string
  targetDate: string
  riskNotes: string
  isPublicPortfolio: boolean
  createdAt: number
}

export type LabsTask = {
  id: string
  projectId: string
  title: string
  assigneeMemberId: string
  priority: 'low' | 'medium' | 'high' | 'critical'
  status: 'todo' | 'in_progress' | 'review' | 'done'
  dueDate: string
  createdAt: number
}

export type LabsMilestone = {
  id: string
  projectId: string
  title: string
  description: string
  status: 'pending_review' | 'approved' | 'revision_requested' | 'rejected' | 'resubmitted'
  clientComments: string
  updatedAt: number
}

export type LabsTicket = {
  id: string
  code: string
  projectId: string | null
  clientName: string
  category: string
  priority: 'low' | 'normal' | 'high' | 'urgent'
  subject: string
  description: string
  status: 'open' | 'in_progress' | 'waiting_client' | 'resolved' | 'closed'
  createdAt: number
}

export type LabsTransaction = {
  id: string
  projectId: string | null
  type: 'payment_received' | 'expense' | 'refund' | 'vendor_cost' | 'hosting_cost' | 'maintenance_income'
  amountInr: number
  paymentRef: string
  invoiceRef: string
  method: string
  date: string
  notes: string
  createdAt: number
}

export type LabsState = {
  enquiries: LabsEnquiry[]
  quotations: LabsQuotation[]
  projects: LabsProject[]
  tasks: LabsTask[]
  milestones: LabsMilestone[]
  tickets: LabsTicket[]
  transactions: LabsTransaction[]
}

const STORAGE_KEY = 'salticor_labs_platform_v1'

/** Honest empty default state — zero fake clients, quotations, or revenue. */
export function emptyLabsState(): LabsState {
  return {
    enquiries: [],
    quotations: [],
    projects: [],
    tasks: [],
    milestones: [],
    tickets: [],
    transactions: [],
  }
}

export function loadLabsState(): LabsState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return emptyLabsState()
    const p = JSON.parse(raw) as Partial<LabsState>
    return {
      enquiries: Array.isArray(p.enquiries) ? p.enquiries : [],
      quotations: Array.isArray(p.quotations) ? p.quotations : [],
      projects: Array.isArray(p.projects) ? p.projects : [],
      tasks: Array.isArray(p.tasks) ? p.tasks : [],
      milestones: Array.isArray(p.milestones) ? p.milestones : [],
      tickets: Array.isArray(p.tickets) ? p.tickets : [],
      transactions: Array.isArray(p.transactions) ? p.transactions : [],
    }
  } catch {
    return emptyLabsState()
  }
}

export function saveLabsState(state: LabsState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // ignore quota
  }
}

export function makeLabsCode(prefix: string): string {
  const year = new Date().getFullYear()
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase()
  return `LAB-${prefix}-${year}-${rand}`
}

export function makeLabsId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
}

export function computeProjectProgress(projectId: string, tasks: LabsTask[]): number {
  const pool = tasks.filter(t => t.projectId === projectId)
  if (pool.length === 0) return 0
  const done = pool.filter(t => t.status === 'done').length
  return Math.round((done / pool.length) * 100)
}

export function computeFinanceSummary(state: LabsState) {
  const quoted = state.quotations
    .filter(q => q.status === 'approved' || q.status === 'sent' || q.status === 'accepted')
    .reduce((acc, q) => acc + q.amountInr, 0)
  const contracted = state.projects.reduce((acc, p) => acc + p.contractedValueInr, 0)
  const collected = state.transactions
    .filter(t => t.type === 'payment_received' || t.type === 'maintenance_income')
    .reduce((acc, t) => acc + t.amountInr, 0)
  const refunds = state.transactions
    .filter(t => t.type === 'refund')
    .reduce((acc, t) => acc + t.amountInr, 0)
  const expenses = state.transactions
    .filter(t => t.type === 'expense' || t.type === 'vendor_cost' || t.type === 'hosting_cost')
    .reduce((acc, t) => acc + t.amountInr, 0)
  const netCollected = Math.max(0, collected - refunds)
  const operatingSurplus = netCollected - expenses
  const outstanding = Math.max(0, contracted - netCollected)
  return { quoted, contracted, collected: netCollected, refunds, expenses, operatingSurplus, outstanding }
}
