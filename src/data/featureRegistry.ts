export type FeatureCategoryId =
  | 'learn_practice'
  | 'career_placement'
  | 'compete_events'
  | 'build_innovate'
  | 'community_identity'

export type FeatureStatus = 'live' | 'config_required' | 'draft'
export type FeatureAccess = 'public' | 'learner' | 'verified'

export type SalticorFeature = {
  id: string
  name: string
  description: string
  category: FeatureCategoryId
  route: string
  access: FeatureAccess
  status: FeatureStatus
  priority: number
  badge?: string
  showInEcosystem?: boolean
  showInNav?: boolean
}

export type FeatureCategory = {
  id: FeatureCategoryId
  code: string
  title: string
  subtitle: string
  accent: 'cyan' | 'crimson' | 'amber' | 'emerald' | 'indigo'
}

export const FEATURE_CATEGORIES: FeatureCategory[] = [
  {
    id: 'learn_practice',
    code: '01',
    title: 'Learn & Practice',
    subtitle: 'Coding arena, Scratchpad IDE, DSA bank, roadmaps, and error debugging tools.',
    accent: 'cyan',
  },
  {
    id: 'career_placement',
    code: '02',
    title: 'Career & Placement',
    subtitle: 'Voice HR interview room, ATS resume studio, cheat-sheets, and placement prep.',
    accent: 'crimson',
  },
  {
    id: 'compete_events',
    code: '03',
    title: 'Compete & Events',
    subtitle: 'Campus championships, hackathons, CTF arena, speed duels, and rankings.',
    accent: 'amber',
  },
  {
    id: 'build_innovate',
    code: '04',
    title: 'Build & Innovate',
    subtitle: 'SALTICOR Labs software services, problem discovery, and product incubation.',
    accent: 'emerald',
  },
  {
    id: 'community_identity',
    code: '05',
    title: 'Community & Identity',
    subtitle: 'Developer groups, campus ambassadors, team registry, and ID verification.',
    accent: 'indigo',
  },
]

/**
 * Single source of truth for all unique public & learner-facing SALTICOR features.
 * Private admin, internal team, and client-private routes are intentionally excluded.
 */
export const FEATURE_REGISTRY: SalticorFeature[] = [
  // CATEGORY 01 — LEARN & PRACTICE
  {
    id: 'practice-arena',
    name: 'Practice Arena',
    description: 'Terminal-verified coding workspace with Scratchpad IDE, AI-Era DSA bank, and Career Skill Lab.',
    category: 'learn_practice',
    route: '/practice',
    access: 'learner',
    status: 'live',
    priority: 1,
    badge: 'Flagship',
    showInEcosystem: true,
    showInNav: true,
  },
  {
    id: 'studio-ide',
    name: 'SALTICOR Studio Terminal',
    description: 'Lightweight multi-language virtual terminal and workspace for code practice.',
    category: 'learn_practice',
    route: '/terminal',
    access: 'learner',
    status: 'live',
    priority: 2,
    showInEcosystem: true,
    showInNav: true,
  },
  {
    id: 'learner-dashboard',
    name: 'Learner Dashboard',
    description: 'Unified progress hub tracking solved problems, streaks, and workspace shortcuts.',
    category: 'learn_practice',
    route: '/dashboard',
    access: 'public',
    status: 'live',
    priority: 3,
    showInEcosystem: true,
    showInNav: true,
  },
  {
    id: 'roadmaps',
    name: 'Roadmaps & Paths',
    description: 'Structured step-by-step learning paths across engineering, data, and security.',
    category: 'learn_practice',
    route: '/roadmaps',
    access: 'public',
    status: 'live',
    priority: 4,
    showInEcosystem: true,
  },
  {
    id: 'handbooks',
    name: 'Handbooks & Tools',
    description: 'Concise technical references, quick command guides, and study resources.',
    category: 'learn_practice',
    route: '/handbooks',
    access: 'public',
    status: 'live',
    priority: 5,
    showInEcosystem: true,
  },
  {
    id: 'learn-hub',
    name: 'Learning Hub',
    description: 'Guided tracks and concept primers designed for structured student learning.',
    category: 'learn_practice',
    route: '/learn',
    access: 'public',
    status: 'live',
    priority: 6,
  },
  {
    id: 'skill-missions',
    name: 'Skill Missions',
    description: 'Focused practical missions building verifiable hands-on coding habits.',
    category: 'learn_practice',
    route: '/missions',
    access: 'public',
    status: 'live',
    priority: 7,
  },
  {
    id: 'error-doctor',
    name: 'Error Doctor',
    description: 'Paste stack traces or compiler errors to diagnose root causes quickly.',
    category: 'learn_practice',
    route: '/error-doctor',
    access: 'public',
    status: 'live',
    priority: 8,
  },
  {
    id: 'mistake-notebook',
    name: 'Mistake Notebook',
    description: 'Review previously missed concepts and turn errors into lasting mastery.',
    category: 'learn_practice',
    route: '/mistake-notebook',
    access: 'public',
    status: 'live',
    priority: 9,
  },

  // CATEGORY 02 — CAREER & PLACEMENT
  {
    id: 'career-hub',
    name: 'Career Hub',
    description: 'Voice HR Interview Room, ATS Resume Studio, Cheat-Sheets, and Official Transcript.',
    category: 'career_placement',
    route: '/pro',
    access: 'learner',
    status: 'live',
    priority: 1,
    badge: 'Free Launch',
    showInEcosystem: true,
    showInNav: true,
  },
  {
    id: 'placement-hub',
    name: 'Placement Hub',
    description: 'Centralized placement readiness, interview checklists, and recruiter tools.',
    category: 'career_placement',
    route: '/placement',
    access: 'public',
    status: 'live',
    priority: 2,
    showInEcosystem: true,
    showInNav: true,
  },
  {
    id: 'scam-check',
    name: 'Scam & Phishing Check',
    description: 'Quick defensive triage for suspicious links, messages, and phishing cues.',
    category: 'career_placement',
    route: '/scam-check',
    access: 'public',
    status: 'live',
    priority: 3,
    showInEcosystem: true,
  },
  {
    id: 'learner-exam',
    name: 'Skill Assessment Exam',
    description: 'Focus-monitored domain assessment for issuing verified learner credentials.',
    category: 'career_placement',
    route: '/learner-exam',
    access: 'public',
    status: 'live',
    priority: 4,
    showInEcosystem: true,
  },

  // CATEGORY 03 — COMPETE & EVENTS
  {
    id: 'events-hub',
    name: 'Events & Campus Championships',
    description: 'Inter-college hackathons, coding competitions, registrations, and schedules.',
    category: 'compete_events',
    route: '/events',
    access: 'public',
    status: 'config_required',
    priority: 1,
    badge: 'Migration Pending',
    showInEcosystem: true,
    showInNav: true,
  },
  {
    id: 'ctf-arena',
    name: 'CTF Arena',
    description: 'Hands-on defensive cybersecurity challenges with interactive decoding labs.',
    category: 'compete_events',
    route: '/ctf',
    access: 'learner',
    status: 'live',
    priority: 2,
    showInEcosystem: true,
    showInNav: true,
  },
  {
    id: 'speed-duels',
    name: '1v1 Speed Duels',
    description: 'Head-to-head timed challenges on Cyber, DSA, Python, C, and SQL questions.',
    category: 'compete_events',
    route: '/duel',
    access: 'public',
    status: 'live',
    priority: 3,
    showInEcosystem: true,
  },
  {
    id: 'squad-quiz',
    name: 'Squad Quiz & Event Kit',
    description: 'Live campus quiz runner and team challenge toolkit for student events.',
    category: 'compete_events',
    route: '/squad-quiz',
    access: 'public',
    status: 'live',
    priority: 4,
    showInEcosystem: true,
  },
  {
    id: 'leaderboard',
    name: 'Leaderboard',
    description: 'Verified learner rankings with Focus-Verified seals and Campus Wars filter.',
    category: 'compete_events',
    route: '/leaderboard',
    access: 'public',
    status: 'live',
    priority: 5,
    showInEcosystem: true,
    showInNav: true,
  },

  // CATEGORY 04 — BUILD & INNOVATE
  {
    id: 'salticor-labs',
    name: 'SALTICOR Labs',
    description: 'Student-led software engineering division for websites, apps, and custom tools.',
    category: 'build_innovate',
    route: '/labs',
    access: 'public',
    status: 'config_required',
    priority: 1,
    badge: 'Migration Pending',
    showInEcosystem: true,
    showInNav: true,
  },
  {
    id: 'labs-services',
    name: 'Labs Services Catalog',
    description: 'Web, app, custom software, automation/AI, and maintenance service scopes.',
    category: 'build_innovate',
    route: '/labs/services',
    access: 'public',
    status: 'live',
    priority: 2,
    showInEcosystem: true,
  },
  {
    id: 'labs-quote',
    name: 'Request a Project Quote',
    description: 'Submit project requirements for scoping and receive a unique reference ID.',
    category: 'build_innovate',
    route: '/labs/quote-request',
    access: 'public',
    status: 'config_required',
    priority: 3,
    showInEcosystem: true,
  },
  {
    id: 'innovation-lab',
    name: 'Innovation Lab',
    description: 'Real-world problem discovery with transparent evaluation and student IP safety.',
    category: 'build_innovate',
    route: '/innovation',
    access: 'public',
    status: 'config_required',
    priority: 4,
    showInEcosystem: true,
    showInNav: true,
  },
  {
    id: 'product-incubator',
    name: 'Product Incubator',
    description: '11-stage exploration pipeline and draft contributor IP agreement records.',
    category: 'build_innovate',
    route: '/innovation/incubator',
    access: 'public',
    status: 'config_required',
    priority: 5,
    showInEcosystem: true,
  },
  {
    id: 'public-projects',
    name: 'Organization Projects',
    description: 'Published software tools and technology projects built by SALTICOR.',
    category: 'build_innovate',
    route: '/projects',
    access: 'public',
    status: 'live',
    priority: 6,
  },

  // CATEGORY 05 — COMMUNITY & IDENTITY
  {
    id: 'community-hub',
    name: 'SALTICOR Community',
    description: 'Student discussions, developer groups, and open project collaboration.',
    category: 'community_identity',
    route: '/community',
    access: 'public',
    status: 'config_required',
    priority: 1,
    badge: 'Migration Pending',
    showInEcosystem: true,
    showInNav: true,
  },
  {
    id: 'campus-ambassadors',
    name: 'Campus Ambassadors',
    description: 'Lead campus tech communities with manual review and anti-abuse safeguards.',
    category: 'community_identity',
    route: '/ambassadors',
    access: 'public',
    status: 'config_required',
    priority: 2,
    showInEcosystem: true,
    showInNav: true,
  },
  {
    id: 'team-leadership',
    name: 'Team & Leadership',
    description: 'Meet the verified founding members and leadership guiding SALTICOR.',
    category: 'community_identity',
    route: '/members',
    access: 'public',
    status: 'live',
    priority: 3,
    showInEcosystem: true,
  },
  {
    id: 'founder-portfolio',
    name: 'Founder Portfolio',
    description: 'Verified portfolio of Uttakaladeba Garnaik — software, security, and AI builds.',
    category: 'community_identity',
    route: '/founder',
    access: 'public',
    status: 'live',
    priority: 4,
    showInEcosystem: true,
  },
  {
    id: 'verify-id',
    name: 'Verify Member ID',
    description: 'Official public verification for SALTICOR membership credentials.',
    category: 'community_identity',
    route: '/verify',
    access: 'public',
    status: 'live',
    priority: 5,
    showInEcosystem: true,
  },
  {
    id: 'verify-batch',
    name: 'Bulk Verification',
    description: 'Recruiter batch lookup for verifying up to 25 SLC-LRN-XXXX IDs at once.',
    category: 'community_identity',
    route: '/verify-batch',
    access: 'public',
    status: 'live',
    priority: 6,
    showInEcosystem: true,
  },
  {
    id: 'contact',
    name: 'Contact & Collaborate',
    description: 'Reach SALTICOR for partnerships, inquiries, and campus collaborations.',
    category: 'community_identity',
    route: '/contact',
    access: 'public',
    status: 'live',
    priority: 7,
  },
]

export function getFeaturesByCategory(category: FeatureCategoryId): SalticorFeature[] {
  return FEATURE_REGISTRY.filter(f => f.category === category).sort((a, b) => a.priority - b.priority)
}
