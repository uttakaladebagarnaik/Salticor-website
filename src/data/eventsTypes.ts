export type EventFormat =
  | 'Inter-College Hackathon'
  | 'Campus vs Campus Championship'
  | 'Coding Competition'
  | 'Website Development Competition'
  | 'Mobile App Development Competition'
  | 'AI & Machine Learning Challenge'
  | 'Cybersecurity & Defensive CTF'
  | 'Project Innovation Competition'
  | 'Data Analytics Challenge'
  | 'Individual Developer Challenge'
  | 'Team-Based Innovation Challenge'

export const EVENT_FORMATS: EventFormat[] = [
  'Inter-College Hackathon',
  'Campus vs Campus Championship',
  'Coding Competition',
  'Website Development Competition',
  'Mobile App Development Competition',
  'AI & Machine Learning Challenge',
  'Cybersecurity & Defensive CTF',
  'Project Innovation Competition',
  'Data Analytics Challenge',
  'Individual Developer Challenge',
  'Team-Based Innovation Challenge',
]

export type DeliveryMode = 'online' | 'offline' | 'hybrid'

export type LifecycleStage =
  | 'draft'
  | 'registration_open'
  | 'live'
  | 'judging'
  | 'results_published'
  | 'completed'
  | 'archived'

export type PrizeFundingStatus =
  | 'proposed'
  | 'sponsor_committed'
  | 'funds_received'
  | 'approved'
  | 'distributed'
  | 'cancelled'

export type SponsorTier =
  | 'Title Partner'
  | 'Platinum Partner'
  | 'Gold Partner'
  | 'Silver Partner'
  | 'Knowledge Partner'
  | 'Prize Partner'

export type CertificateType =
  | 'participant'
  | 'winner'
  | 'runner_up'
  | 'special_award'
  | 'volunteer'
  | 'judge'
  | 'organizing_team'

export type JudgingCriterion = {
  id: string
  name: string
  maxScore: number
  weightPct: number
}

export type ReadinessChecklist = {
  rulesApproved: boolean
  venueConfirmed: boolean
  organizingTeamAssigned: boolean
  judgesConfirmed: boolean
  problemStatementsReviewed: boolean
  prizeFundingFinalized: boolean
  participantTermsPublished: boolean
  registrationTested: boolean
  submissionTested: boolean
}

export const READINESS_LABELS: Array<{ key: keyof ReadinessChecklist; label: string }> = [
  { key: 'rulesApproved', label: 'Rules & regulations approved' },
  { key: 'venueConfirmed', label: 'Venue or online platform confirmed' },
  { key: 'organizingTeamAssigned', label: 'Organizing team assigned' },
  { key: 'judgesConfirmed', label: 'Judges confirmed' },
  { key: 'problemStatementsReviewed', label: 'Problem statements reviewed' },
  { key: 'prizeFundingFinalized', label: 'Prize funding confirmed / award structure finalized' },
  { key: 'participantTermsPublished', label: 'Participant terms & privacy notice published' },
  { key: 'registrationTested', label: 'Registration workflow tested' },
  { key: 'submissionTested', label: 'Submission process tested' },
]

export type CollegeRecord = {
  id: string
  name: string
  city: string
  state: string
  representativeName: string
  officialEmail: string
  verificationStatus: 'pending' | 'verified' | 'rejected'
  campusPoints: number
  createdAt: number
}

export type ChampionshipEvent = {
  id: string
  slug: string
  title: string
  tagline: string
  description: string
  format: EventFormat
  deliveryMode: DeliveryMode
  location: string
  stage: LifecycleStage
  isPublished: boolean
  minTeamSize: number
  maxTeamSize: number
  allowIndividual: boolean
  maxParticipants: number | null
  waitlistEnabled: boolean
  feeMode: 'free' | 'paid_prepared'
  feeAmountInr: number
  registrationDeadline: string
  submissionDeadline: string
  startsAt: string
  endsAt: string
  eligibility: string
  rules: string
  schedule: Array<{ time: string; title: string }>
  problemStatements: Array<{ id: string; title: string; summary: string }>
  problemStatementsPublished: boolean
  judgingCriteria: JudgingCriterion[]
  faqs: Array<{ q: string; a: string }>
  contactEmail: string
  readiness: ReadinessChecklist
  createdAt: number
}

export type EventTeam = {
  id: string
  eventId: string
  name: string
  inviteCode: string
  collegeName: string
  leaderId: string
  members: Array<{ learnerId: string; displayName: string; role: 'leader' | 'member' }>
  status: 'pending' | 'confirmed' | 'waitlisted' | 'rejected'
  rulesAccepted: boolean
  guardianConsent: boolean
  createdAt: number
}

export type EventSubmission = {
  id: string
  eventId: string
  teamId: string
  teamName: string
  title: string
  description: string
  problemAddressed: string
  solutionOverview: string
  techStack: string
  repoUrl: string
  demoUrl: string
  presentationUrl: string
  contributions: string
  locked: boolean
  submittedAt: number
  updatedAt: number
}

export type EventPrize = {
  id: string
  eventId: string
  title: string
  category: 'team' | 'individual' | 'special' | 'non_cash'
  amountInr: number | null
  description: string
  fundingSource: string
  fundingStatus: PrizeFundingStatus
  recipientLabel: string
  distributedAt: number | null
}

export type EventSponsor = {
  id: string
  eventId: string | null
  companyName: string
  tier: SponsorTier
  contributionType: 'cash' | 'in_kind' | 'prize' | 'partnership'
  summary: string
  status: 'inquiry' | 'pending_review' | 'approved' | 'rejected'
  contactEmail: string
  createdAt: number
}

export type EventCertificate = {
  id: string
  eventId: string
  eventTitle: string
  code: string
  type: CertificateType
  recipientName: string
  awardLabel: string
  issuerName: string
  status: 'valid' | 'revoked'
  issuedAt: number
}

export type EventAnnouncement = {
  id: string
  eventId: string
  title: string
  body: string
  deliveryStatus: 'published_in_app' | 'email_pending_config'
  createdAt: number
}

export type EventJudgeScore = {
  id: string
  eventId: string
  submissionId: string
  judgeName: string
  scores: Record<string, number>
  weightedTotal: number
  comments: string
  approved: boolean
  updatedAt: number
}

export type EventsPlatformState = {
  events: ChampionshipEvent[]
  colleges: CollegeRecord[]
  teams: EventTeam[]
  submissions: EventSubmission[]
  prizes: EventPrize[]
  sponsors: EventSponsor[]
  certificates: EventCertificate[]
  announcements: EventAnnouncement[]
  scores: EventJudgeScore[]
}
