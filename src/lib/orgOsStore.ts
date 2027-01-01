import { foundingMembers } from '../data/members'

export type ReadinessStatus =
  | 'Not Started'
  | 'In Progress'
  | 'Configuration Required'
  | 'Testing'
  | 'Blocked'
  | 'Ready for Review'
  | 'Approved for Launch'
  | 'Live'

export type EmpairItem = {
  id: string
  title: string
  type: 'objective' | 'milestone' | 'expense' | 'approved_allocation' | 'roadmap'
  amountInr: number
  status: string
  notes: string
  createdAt: number
}

export type PolicyDocument = {
  slug: string
  title: string
  status: 'draft_unreviewed' | 'pending_review' | 'approved_by_founder' | 'published'
  summary: string
}

export type SubscriptionPlanDraft = {
  code: string
  name: string
  tier: 'free' | 'premium' | 'institutional'
  billingCycle: 'none' | 'monthly' | 'annual' | 'custom'
  priceNote: string
  aiLimitNote: string
  approvalStatus: 'draft_pending_approval' | 'approved' | 'retired'
  published: boolean
}

export type OrgOsState = {
  empairItems: EmpairItem[]
  policies: PolicyDocument[]
  teamNotes: Array<{ id: string; memberId: string; task: string; status: 'assigned' | 'review' | 'done'; deadline: string }>
}

export const INITIAL_POLICIES: PolicyDocument[] = [
  { slug: 'terms-of-service', title: 'Terms of Service', status: 'draft_unreviewed', summary: 'Platform usage terms — pending legal review before publishing.' },
  { slug: 'privacy-policy', title: 'Privacy Policy', status: 'draft_unreviewed', summary: 'Data handling, learner IDs, and device-only CV storage notice.' },
  { slug: 'refund-cancellation', title: 'Refund & Cancellation Policy', status: 'draft_unreviewed', summary: 'Draft required before activating any paid subscription or checkout.' },
  { slug: 'subscription-terms', title: 'Subscription Terms', status: 'draft_unreviewed', summary: 'Renewal, expiration, and grace-period rules (draft).' },
  { slug: 'event-rules', title: 'Event Rules', status: 'draft_unreviewed', summary: 'Conduct, eligibility, and tie-breaking baseline for Events.' },
  { slug: 'prize-competition-terms', title: 'Prize & Competition Terms', status: 'draft_unreviewed', summary: 'Funding verification and payout rules for championships.' },
  { slug: 'client-service-agreement', title: 'Client Service Agreement', status: 'draft_unreviewed', summary: 'SALTICOR Labs scoping, revision limits, and handover terms.' },
  { slug: 'ip-policy', title: 'Intellectual Property Policy', status: 'draft_unreviewed', summary: 'Protects student ownership until signed written agreements exist.' },
  { slug: 'cookie-data-notice', title: 'Cookie & Data Notice', status: 'draft_unreviewed', summary: 'Local storage & session usage notice.' },
  { slug: 'community-guidelines', title: 'Community Guidelines', status: 'draft_unreviewed', summary: 'Anti-spam, harassment, plagiarism, and safety standards.' },
]

export const PLAN_DRAFTS: SubscriptionPlanDraft[] = [
  {
    code: 'salticor-free',
    name: 'Free Learner Tier',
    tier: 'free',
    billingCycle: 'none',
    priceNote: '₹0 (Launch Mode)',
    aiLimitNote: 'Shared rate-limited quota',
    approvalStatus: 'draft_pending_approval',
    published: false,
  },
  {
    code: 'salticor-premium',
    name: 'Premium Learner Tier (Draft)',
    tier: 'premium',
    billingCycle: 'monthly',
    priceNote: 'Pricing TBD — awaiting founder approval',
    aiLimitNote: 'Higher cap pending Gemini cost analysis',
    approvalStatus: 'draft_pending_approval',
    published: false,
  },
  {
    code: 'salticor-institution',
    name: 'Institutional / Campus Package (Draft)',
    tier: 'institutional',
    billingCycle: 'custom',
    priceNote: 'Custom quote after review',
    aiLimitNote: 'Scoped per institution',
    approvalStatus: 'draft_pending_approval',
    published: false,
  },
]

export const MIGRATION_AUDIT: Array<{ file: string; status: string; notes: string }> = [
  {
    file: '202701010001_practice_submissions_and_rls.sql',
    status: 'Confirmed Executed',
    notes: 'Confirmed applied by project owner.',
  },
  {
    file: '202701010002_events_championship_platform.sql',
    status: 'Pending Remote Verification',
    notes: 'Not executed automatically; verify in Supabase SQL Editor.',
  },
  {
    file: '202701010003_salticor_labs_platform.sql',
    status: 'Pending Remote Verification',
    notes: 'Not executed automatically; verify in Supabase SQL Editor.',
  },
  {
    file: '202701010004_community_ambassador_innovation.sql',
    status: 'Pending Remote Verification',
    notes: 'Not executed automatically; verify in Supabase SQL Editor.',
  },
  {
    file: '202701010005_organization_os_and_monetization.sql',
    status: 'Pending Remote Verification',
    notes: 'Created in Master Prompt 7; review before executing remotely.',
  },
]

export const LAUNCH_READINESS_ITEMS: Array<{ division: string; status: ReadinessStatus; blocker: string }> = [
  { division: 'Public Website & SEO', status: 'Ready for Review', blocker: 'Verify custom sitemap & OG images post-deploy.' },
  { division: 'Practice Arena & Scratchpad', status: 'Ready for Review', blocker: 'Confirm live Worker sync after deployment.' },
  { division: 'Events & Campus Championships', status: 'Configuration Required', blocker: 'Apply migration 202701010002 remotely.' },
  { division: 'SALTICOR Labs & Client Portal', status: 'Configuration Required', blocker: 'Apply migration 202701010003 remotely.' },
  { division: 'Community, Ambassadors & Innovation', status: 'Configuration Required', blocker: 'Apply migration 202701010004 remotely.' },
  { division: 'Organization OS & Entitlements', status: 'Configuration Required', blocker: 'Apply migration 202701010005 remotely.' },
  { division: 'Razorpay Live Billing', status: 'Blocked', blocker: 'Explicit founder approval + live webhook secret verification required.' },
  { division: 'Email Delivery (Transactional)', status: 'Configuration Required', blocker: 'No confirmed SMTP/provider API configured for automated sends.' },
  { division: 'Legal Policies', status: 'Blocked', blocker: 'All 10 policy documents remain unreviewed drafts.' },
]

export const DIVISIONS = [
  { slug: 'labs', name: 'SALTICOR Labs', route: '/labs', ownerId: foundingMembers[0].id, status: 'Configuration Required' as ReadinessStatus },
  { slug: 'events', name: 'SALTICOR Events', route: '/events', ownerId: foundingMembers[0].id, status: 'Configuration Required' as ReadinessStatus },
  { slug: 'academy', name: 'SALTICOR Academy (Practice)', route: '/practice', ownerId: foundingMembers[3].id, status: 'Ready for Review' as ReadinessStatus },
  { slug: 'community', name: 'SALTICOR Community', route: '/community', ownerId: foundingMembers[1].id, status: 'Configuration Required' as ReadinessStatus },
  { slug: 'innovation', name: 'SALTICOR Innovation Lab', route: '/innovation', ownerId: foundingMembers[2].id, status: 'Configuration Required' as ReadinessStatus },
  { slug: 'ambassadors', name: 'Campus Ambassadors', route: '/ambassadors', ownerId: foundingMembers[0].id, status: 'Configuration Required' as ReadinessStatus },
]

const STORAGE_KEY = 'salticor_org_os_v1'

export function emptyOrgOsState(): OrgOsState {
  return { empairItems: [], policies: INITIAL_POLICIES, teamNotes: [] }
}

export function loadOrgOsState(): OrgOsState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return emptyOrgOsState()
    const p = JSON.parse(raw) as Partial<OrgOsState>
    return {
      empairItems: Array.isArray(p.empairItems) ? p.empairItems : [],
      policies: Array.isArray(p.policies) && p.policies.length > 0 ? p.policies : INITIAL_POLICIES,
      teamNotes: Array.isArray(p.teamNotes) ? p.teamNotes : [],
    }
  } catch {
    return emptyOrgOsState()
  }
}

export function saveOrgOsState(state: OrgOsState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // ignore quota
  }
}

export function makeOsId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
}
