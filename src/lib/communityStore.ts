export type CommunityPostType =
  | 'text'
  | 'image'
  | 'link'
  | 'project_showcase'
  | 'question'
  | 'resource'
  | 'event_announcement'

export type CommunityPost = {
  id: string
  authorLabel: string
  authorId: string
  postType: CommunityPostType
  visibility: 'public' | 'members_only'
  groupSlug: string
  title: string
  body: string
  externalUrl: string
  likes: number
  bookmarked: boolean
  moderationStatus: 'visible' | 'hidden' | 'flagged'
  createdAt: number
}

export type CommunityComment = {
  id: string
  postId: string
  authorLabel: string
  body: string
  createdAt: number
}

export type CommunityGroup = {
  slug: string
  name: string
  category: string
  description: string
  visibility: 'public' | 'private' | 'invite_only'
  memberCount: number
  joined: boolean
}

export type CollabProjectStatus =
  | 'idea'
  | 'looking_for_team'
  | 'team_formation'
  | 'development'
  | 'testing'
  | 'pilot'
  | 'completed'
  | 'archived'

export type CollabProject = {
  id: string
  title: string
  ownerLabel: string
  summary: string
  requiredSkills: string[]
  repoUrl: string
  demoUrl: string
  status: CollabProjectStatus
  visibility: 'public' | 'members_only' | 'private'
  promotedLabsCode: string
  applicants: Array<{ id: string; name: string; role: string; status: 'pending' | 'approved' | 'rejected' }>
  createdAt: number
}

export type AmbassadorStatus =
  | 'submitted'
  | 'under_review'
  | 'shortlisted'
  | 'interview'
  | 'approved'
  | 'rejected'
  | 'withdrawn'

export type AmbassadorApplication = {
  id: string
  referenceCode: string
  applicantName: string
  identityCode: string
  collegeName: string
  courseYear: string
  email: string
  interests: string
  motivation: string
  previousInvolvement: string
  consent: boolean
  status: AmbassadorStatus
  referralCode: string
  createdAt: number
}

export type InnovationStage =
  | 'problem_submitted'
  | 'initial_review'
  | 'accepted_for_exploration'
  | 'idea_development'
  | 'team_formation'
  | 'prototype'
  | 'internal_review'
  | 'pilot_testing'
  | 'product_development'
  | 'launched'
  | 'archived_or_rejected'

export const INNOVATION_STAGES: Array<{ id: InnovationStage; label: string }> = [
  { id: 'problem_submitted', label: 'Problem Submitted' },
  { id: 'initial_review', label: 'Initial Review' },
  { id: 'accepted_for_exploration', label: 'Accepted for Exploration' },
  { id: 'idea_development', label: 'Idea Development' },
  { id: 'team_formation', label: 'Team Formation' },
  { id: 'prototype', label: 'Prototype' },
  { id: 'internal_review', label: 'Internal Review' },
  { id: 'pilot_testing', label: 'Pilot Testing' },
  { id: 'product_development', label: 'Product Development' },
  { id: 'launched', label: 'Launched' },
  { id: 'archived_or_rejected', label: 'Archived / Rejected' },
]

export type InnovationProblem = {
  id: string
  slug: string
  referenceCode: string
  title: string
  description: string
  affectedUsers: string
  domain: string
  locationRegion: string
  expectedImpact: string
  visibility: 'public' | 'private' | 'restricted'
  consent: boolean
  stage: InnovationStage
  createdAt: number
}

export type ContributorAgreement = {
  id: string
  projectTitle: string
  contributorName: string
  contributionSummary: string
  ownershipNote: string
  licenseNote: string
  status: 'draft_unsigned' | 'pending_review' | 'signed_confirmed'
  updatedAt: number
}

export type ModerationReport = {
  id: string
  targetType: 'post' | 'comment' | 'member'
  targetId: string
  reason: string
  status: 'open' | 'reviewing' | 'resolved' | 'dismissed'
  createdAt: number
}

export type CommunityNotification = {
  id: string
  category: string
  message: string
  isRead: boolean
  emailStatus: 'in_app_only' | 'pending_config'
  createdAt: number
}

export type CommunityState = {
  posts: CommunityPost[]
  comments: CommunityComment[]
  groups: CommunityGroup[]
  collabProjects: CollabProject[]
  ambassadors: AmbassadorApplication[]
  problems: InnovationProblem[]
  agreements: ContributorAgreement[]
  reports: ModerationReport[]
  notifications: CommunityNotification[]
}

export const DEFAULT_GROUPS: CommunityGroup[] = [
  { slug: 'web-development', name: 'Web Development', category: 'Engineering', description: 'HTML, CSS, React, TypeScript, Vite, and modern web architecture.', visibility: 'public', memberCount: 0, joined: false },
  { slug: 'app-development', name: 'App Development', category: 'Engineering', description: 'Progressive Web Apps and mobile-friendly student builds.', visibility: 'public', memberCount: 0, joined: false },
  { slug: 'artificial-intelligence', name: 'Artificial Intelligence', category: 'AI & ML', description: 'Practical AI workflows, prompting, and responsible integrations.', visibility: 'public', memberCount: 0, joined: false },
  { slug: 'cybersecurity', name: 'Cybersecurity', category: 'Security', description: 'Defensive security, OWASP hygiene, networking, and safe CTFs.', visibility: 'public', memberCount: 0, joined: false },
  { slug: 'data-analytics', name: 'Data Analytics', category: 'Data', description: 'SQL, Python, cleaning pipelines, and visual analytics.', visibility: 'public', memberCount: 0, joined: false },
  { slug: 'open-source', name: 'Open Source', category: 'Collaboration', description: 'Git workflows, documentation, and student open-source projects.', visibility: 'public', memberCount: 0, joined: false },
  { slug: 'competitive-programming', name: 'Competitive Programming', category: 'DSA', description: 'Algorithms, problem solving, and campus contest prep.', visibility: 'public', memberCount: 0, joined: false },
  { slug: 'startup-innovation', name: 'Startup & Innovation', category: 'Innovation', description: 'Real-world problem discovery and early-stage product exploration.', visibility: 'invite_only', memberCount: 0, joined: false },
]

const STORAGE_KEY = 'salticor_community_platform_v1'

/** Honest empty default state — zero fabricated posts, users, engagement, or ambassadors. */
export function emptyCommunityState(): CommunityState {
  return {
    posts: [],
    comments: [],
    groups: DEFAULT_GROUPS,
    collabProjects: [],
    ambassadors: [],
    problems: [],
    agreements: [],
    reports: [],
    notifications: [],
  }
}

export function loadCommunityState(): CommunityState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return emptyCommunityState()
    const p = JSON.parse(raw) as Partial<CommunityState>
    return {
      posts: Array.isArray(p.posts) ? p.posts : [],
      comments: Array.isArray(p.comments) ? p.comments : [],
      groups: Array.isArray(p.groups) && p.groups.length > 0 ? p.groups : DEFAULT_GROUPS,
      collabProjects: Array.isArray(p.collabProjects) ? p.collabProjects : [],
      ambassadors: Array.isArray(p.ambassadors) ? p.ambassadors : [],
      problems: Array.isArray(p.problems) ? p.problems : [],
      agreements: Array.isArray(p.agreements) ? p.agreements : [],
      reports: Array.isArray(p.reports) ? p.reports : [],
      notifications: Array.isArray(p.notifications) ? p.notifications : [],
    }
  } catch {
    return emptyCommunityState()
  }
}

export function saveCommunityState(state: CommunityState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // ignore quota
  }
}

export function makeCommCode(prefix: string): string {
  const year = new Date().getFullYear()
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase()
  return `SLC-${prefix}-${year}-${rand}`
}

export function makeCommId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
}

export function slugifyText(value: string): string {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64) || makeCommId('slug')
}
