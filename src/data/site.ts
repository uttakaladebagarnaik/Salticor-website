import {
  BrainCircuit,
  Code2,
  Compass,
  Globe2,
  Layers3,
  Radio,
  Shield,
  Sparkles,
  Zap,
  type LucideIcon,
} from 'lucide-react'

export type DepartmentInfo = {
  no: string
  slug: string
  name: string
  shortName: string
  copy: string
  icon: LucideIcon
  accent?: 'red' | 'blue'
}

export const departmentsList: DepartmentInfo[] = [
  {
    no: '01',
    slug: 'software-development',
    name: 'Software Development',
    shortName: 'Software Development',
    copy: 'Design and build reliable software through strong fundamentals and collaborative engineering practice.',
    icon: Code2,
    accent: 'blue',
  },
  {
    no: '02',
    slug: 'ai-machine-learning',
    name: 'Artificial Intelligence & Machine Learning',
    shortName: 'AI & Machine Learning',
    copy: 'Explore intelligent systems, applied research and responsible AI for real-world impact.',
    icon: BrainCircuit,
    accent: 'blue',
  },
  {
    no: '03',
    slug: 'cybersecurity',
    name: 'Cybersecurity & Ethical Hacking',
    shortName: 'Cybersecurity',
    copy: 'Understand security through ethical learning, threat awareness, network fundamentals and defense.',
    icon: Shield,
    accent: 'red',
  },
  {
    no: '04',
    slug: 'web-development',
    name: 'Web Development',
    shortName: 'Web Development',
    copy: 'Create accessible, high-performance web experiences from interface craft to full-stack infrastructure.',
    icon: Globe2,
    accent: 'blue',
  },
  {
    no: '05',
    slug: 'app-development',
    name: 'App Development',
    shortName: 'App Development',
    copy: 'Build thoughtful mobile experiences and connected services designed for people on the move.',
    icon: Radio,
    accent: 'blue',
  },
  {
    no: '06',
    slug: 'ui-ux-design',
    name: 'UI/UX & Graphic Design',
    shortName: 'Design & Media',
    copy: 'Make complex systems clear and compelling through research, interface craft and visual identity.',
    icon: Sparkles,
    accent: 'blue',
  },
  {
    no: '07',
    slug: 'research-innovation',
    name: 'Research & Innovation',
    shortName: 'Research & Innovation',
    copy: 'Investigate new questions and turn disciplined exploration into practical technical experiments.',
    icon: Compass,
    accent: 'blue',
  },
  {
    no: '08',
    slug: 'hackathons-competitions',
    name: 'Hackathons & Competitions',
    shortName: 'Hackathons',
    copy: 'Sharpen teamwork under real deadlines, ship fast prototypes and learn from every challenge.',
    icon: Zap,
    accent: 'red',
  },
  {
    no: '09',
    slug: 'media-communications',
    name: 'Media & Communications',
    shortName: 'Communications',
    copy: 'Tell the story of the organization and share member progress with clarity and craft.',
    icon: Layers3,
    accent: 'blue',
  },
]

export const heroDomainHighlights = [
  'Development',
  'Cybersecurity',
  'Artificial Intelligence',
  'Research & Innovation',
] as const

export const corePrinciples = [
  {
    no: '01',
    tag: 'CURIOSITY',
    title: 'Ask better questions.',
    copy: 'Explore emerging systems with discipline, critical thinking and an open mind.',
  },
  {
    no: '02',
    tag: 'CRAFT',
    title: 'Build things that matter.',
    copy: 'Master the fundamentals and take pride in engineering clarity and visual detail.',
  },
  {
    no: '03',
    tag: 'COMMUNITY',
    title: 'Grow by sharing.',
    copy: 'Teach what you learn, collaborate across disciplines and elevate every member.',
  },
] as const

export const milestoneTracks = [
  {
    step: '01',
    title: 'Hackathons & Challenges',
    detail: 'Verified competition entries and awards will be logged here as the team competes.',
  },
  {
    step: '02',
    title: 'Systems & Projects Shipped',
    detail: 'Real releases published by SALTICOR members through the admin publishing desk.',
  },
  {
    step: '03',
    title: 'Certifications & Research',
    detail: 'Technical milestones earned through continuous learning across our core domains.',
  },
  {
    step: '04',
    title: 'Workshops & Community',
    detail: 'Sessions, study sprints and collaborative builds hosted by the organization.',
  },
] as const
