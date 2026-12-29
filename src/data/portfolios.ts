import { foundingMembers } from './members'

export type SocialLinks = {
  github?: string
  linkedin?: string
  instagram?: string
  youtube?: string
  portfolio?: string
  x?: string
  other?: string
}

export type PortfolioProject = {
  title: string
  description?: string
  url?: string
  stack?: string[]
}

export type PortfolioEntry = {
  title: string
  org?: string
  period?: string
  description?: string
  url?: string
}

export type MemberPortfolioRecord = {
  id?: string
  member_id: string
  full_name: string
  designation: string
  photo_url: string
  tagline: string
  bio: string
  vision: string
  philosophy: string
  education: PortfolioEntry[]
  skills: string[]
  languages: string[]
  tools: string[]
  projects: PortfolioProject[]
  achievements: PortfolioEntry[]
  certifications: PortfolioEntry[]
  experience: PortfolioEntry[]
  career_interests: string[]
  social_links: SocialLinks
  approved_contact: string
  is_public: boolean
}

export function safeExternalUrl(url: string | undefined | null): string | null {
  if (!url) return null
  const trimmed = url.trim()
  if (!trimmed) return null
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.toString()
    return null
  } catch {
    return null
  }
}

export function sanitizeSocialLinks(raw: unknown): SocialLinks {
  if (!raw || typeof raw !== 'object') return {}
  const src = raw as Record<string, unknown>
  const out: SocialLinks = {}
  for (const key of ['github', 'linkedin', 'instagram', 'youtube', 'portfolio', 'x', 'other'] as const) {
    const clean = safeExternalUrl(typeof src[key] === 'string' ? src[key] : '')
    if (clean) out[key] = clean
  }
  return out
}

/**
 * Baseline portfolio records derived strictly from existing REAL member profiles
 * in src/data/members.ts. Zero invented social links, projects or achievements.
 */
export function getBaselinePortfolios(): MemberPortfolioRecord[] {
  return foundingMembers.map(m => {
    if (m.id === 'SLC-F001') {
      return {
        member_id: m.id,
        full_name: 'Uttakaladeba Garnaik',
        designation: 'Founder & Team Leader',
        photo_url: m.photo,
        tagline: 'Independent Developer | Software Engineer in Progress | Cybersecurity Enthusiast | Data Analytics Learner',
        bio: 'I am Uttakaladeba Garnaik, an independent developer and B.Tech Computer Science & Engineering student at NIT Bhubaneswar. I focus on building practical software products, cybersecurity platforms, Python developer tools and data-driven solutions.\n\nMy mission is to transform real-world problems into working, maintainable software systems rather than static theory.\n\nMy core interests include cybersecurity and cyber-fraud response, full-stack software engineering, Python tooling, data analytics, applied AI and technology entrepreneurship.\n\nI believe in learning continuously, engineering honestly and building solutions that create practical value.',
        vision: 'Transform real-world problems into working, maintainable software systems rather than static theory.',
        philosophy: 'Learn continuously. Engineer honestly. Build solutions that create practical value.',
        education: [{ title: 'B.Tech in Computer Science & Engineering', org: 'NIT Bhubaneswar', period: 'Ongoing' }],
        skills: ['Python', 'C', 'JavaScript', 'SQL', 'MySQL', 'PostgreSQL', 'MongoDB', 'Supabase', 'Kali Linux', 'Linux', 'Security Fundamentals', 'Threat Analysis Concepts', 'Cyber-Fraud Response', 'Networking Foundations', 'Data Cleaning', 'Data Interpretation', 'Data Visualization', 'AI-Powered App Dev', 'Google GenAI SDK', 'Gemini Integration'],
        languages: ['Python', 'C', 'JavaScript', 'SQL', 'HTML5', 'CSS3'],
        tools: ['React', 'Vite', 'FastAPI', 'Node.js', 'Express.js', 'Git', 'GitHub', 'VS Code', 'Postman', 'Figma'],
        projects: [
          {
            title: 'SALTICOR Command Center',
            url: 'https://github.com/uttakaladebagarnaik/salticor-command-center',
            description: 'Flagship cybersecurity and cyber-fraud response platform designed to bridge the Golden-Hour response gap: UTR/RRN & UPI extraction, evidence dossiers, suspicious APK/URL/call/scam-text inspection, WHOIS/TLS checks, AI-assisted & deterministic risk scoring, Odisha/worldwide threat mapping, multilingual PDF reports, and SHA-256/QR verification.',
            stack: ['Python', 'FastAPI', 'Uvicorn', 'Pydantic', 'Gemini 2.5 Flash', 'fpdf2', 'Leaflet', 'Tailwind CSS'],
          },
          {
            title: 'PipeTrace (Published on PyPI v0.1.0)',
            url: 'https://github.com/uttakaladebagarnaik/pipetrace',
            description: 'Open-source Python developer toolkit for execution pipeline tracing and debugging of chained DataFrame operations: structural diffs, timing, empty-output detection, join row-explosion warnings, NaN insights, Rich terminal audit tables, and Jupyter HTML previews.',
            stack: ['Python', 'PyPI', 'Rich', 'Pandas'],
          },
          {
            title: 'Landsafe-NER',
            url: 'https://github.com/uttakaladebagarnaik/Landsafe-NER',
            description: 'Smart India Hackathon 2026 (SIH26001) AI-based early warning and landslide risk monitoring prototype for the North Eastern Region of India with Open-Meteo telemetry, citizen hazard reporting, geospatial risk visualization, and alert management.',
            stack: ['React', 'Vite', 'Leaflet', 'Node.js', 'Express.js', 'CSS3'],
          },
          {
            title: 'EMPAIR / LIFE OS',
            url: 'https://github.com/uttakaladebagarnaik/empair-life-os',
            description: 'Personal productivity and life-management ecosystem uniting attendance tracking, daily routine, tasks/goals, journal/notes, and expense tracking. Roadmap includes document vault, AI summarization, offline-first support, and cloud sync. Status: In Development.',
            stack: ['React', 'Vite', 'Node.js', 'Express', 'PostgreSQL'],
          },
          {
            title: 'HACKROSTER / HACKMATE',
            description: 'Concept/prototype hackathon collaboration and team-building platform covering candidate intake, skill/role filtering, shortlist status pipelines, and team roster management.',
            stack: ['HTML5', 'CSS3', 'JavaScript', 'Node.js', 'Express', 'MongoDB'],
          },
          {
            title: 'INDUSTRIGUARD-AI',
            url: 'https://github.com/uttakaladebagarnaik/INDUSTRIGUARD-AI',
            description: 'Industrial safety intelligence prototype combining computer vision hazard detection, web monitoring, and Arduino-based warning alerts (BPUT Hackathon 2026 context).',
            stack: ['Python', 'Computer Vision', 'Web', 'Arduino'],
          },
          {
            title: 'UTTAKALA-EVO',
            url: 'https://github.com/uttakaladebagarnaik/Uttakala-EVO',
            description: 'JARVIS-inspired personal virtual assistant workspace built with React, Vite, and Node.js.',
            stack: ['React', 'Vite', 'Node.js'],
          },
          {
            title: 'Personal Developer Portfolio',
            url: 'https://github.com/uttakaladebagarnaik/uttakaladeba-portfolio/',
            description: 'Personal developer portfolio presenting technical skills, projects, learning progress, and professional identity.',
            stack: ['HTML5', 'CSS3', 'JavaScript', 'GitHub Pages'],
          },
        ],
        achievements: [
          {
            title: 'PipeTrace v0.1.0 — Published on PyPI',
            org: 'Open-Source Python Package',
            description: 'Verified live at pypi.org/project/pipetrace/ (pip install pipetrace).',
          },
          {
            title: 'Smart India Hackathon 2026 — Landsafe-NER (SIH26001)',
            org: 'Participation & Team Leadership',
            period: '2026',
            description: 'AI-based early warning and landslide risk monitoring prototype for Northeast India.',
          },
          {
            title: 'MySQL Coursework Completion',
            org: 'Database Foundations',
            description: 'Relational queries, filtering, aggregations, and schema structures.',
          },
        ],
        certifications: [],
        experience: [],
        career_interests: ['Cybersecurity & Cyber-Fraud Response', 'Full-Stack Software Engineering', 'Python Tooling', 'Data Analytics', 'Applied AI', 'Technology Entrepreneurship'],
        social_links: {
          github: 'https://github.com/uttakaladebagarnaik',
          linkedin: 'https://www.linkedin.com/in/uttakaladeba-garnaik-39b238430/',
          instagram: 'https://www.instagram.com/uttakala_deba/',
          youtube: 'https://www.youtube.com/@uttakaladeba',
          portfolio: 'https://uttakaladebagarnaik.github.io/uttakaladeba-portfolio/',
        },
        approved_contact: 'uttakaladeba.codes@gmail.com',
        is_public: true,
      }
    }
    if (m.id === 'SLC-F003') {
      return {
        member_id: m.id,
        full_name: 'Ashirbada Barik',
        designation: m.designation,
        photo_url: m.photo,
        tagline: 'Anshu · ashirbada.codes | Life Long Learner · Electrical Engineering, AI & Rapid Prototyping',
        bio: 'Ashirbada Barik (Anshu) is an Electrical Engineering student exploring the intersection of engineering, artificial intelligence and rapid prototyping. He enjoys experimenting with AI workflows, building early-stage prototypes and contributing to collaborative hackathon teams. His approach combines research, problem framing, documentation, presentation and hands-on learning. Through his personal identity, Life Long Learner, he aims to continuously explore technology and turn ideas into useful solutions.',
        vision: 'Continuously explore technology and turn ideas into useful solutions through the personal identity Life Long Learner.',
        philosophy: 'Life Long Learner',
        education: [
          {
            title: 'B.Tech — Electrical Engineering',
            org: 'Nalanda Institute of Technology, Bhubaneswar · Odisha, India',
            period: 'In Progress · Expected 2030',
          },
          {
            title: 'CHSE (+2)',
            org: '489 marks · 81.5%',
            period: 'Completed · 2026',
          },
        ],
        skills: [
          'Electrical Engineering fundamentals',
          'Python — Beginner',
          'C++ — Beginner',
          'HTML — Beginner',
          'SQL — Learning/Exploring',
          'Git & GitHub — Learning/Exploring',
          'Microsoft Excel — Advanced (self-reported)',
          'AI assistants and research workflows',
          'Rapid prototyping and AI-assisted development',
          'Documentation and presentations',
          'Communication, creativity and leadership',
        ],
        languages: ['Odia (Fluent)', 'Hindi (Intermediate)', 'English (Intermediate)'],
        tools: [
          'ChatGPT',
          'Claude',
          'Gemini',
          'Microsoft Copilot',
          'Grok',
          'Perplexity',
          'NotebookLM',
          'Google AI Studio',
          'Manus AI',
          'Lovable',
          'Emergent',
          'Replit',
          'Canva',
        ],
        projects: [
          {
            title: 'Gaon to Growth',
            url: 'https://gaongrowth-nnzbxfbq.manus.space',
            description:
              'Early-stage prototype for Self-Help Group women to showcase and sell products online. Built using Manus AI and AI-assisted workflows. Status: Prototype.',
            stack: ['Manus AI', 'AI-Assisted Workflows', 'Prototype'],
          },
          {
            title: 'StudySpark AI',
            description:
              'AI-powered educational study companion concept explored through Google AI Studio. Status: Concept / exploration.',
            stack: ['Google AI Studio', 'Concept'],
          },
          {
            title: 'Advanced AI Calculator',
            description:
              'Proposed AI-assisted calculator experience. Status: Concept.',
            stack: ['AI-Assisted', 'Concept'],
          },
          {
            title: 'SIH Internal Hackathon',
            description:
              'Team leader of a six-member team working on weather-warning detection and emergency-alert use cases with broader landslide/risk-monitoring exploration. Status: Internal hackathon leadership (no national win claimed).',
            stack: ['Team Leadership', 'Weather-Warning Detection'],
          },
          {
            title: 'Life Long Learner Hub & Mini-Scripts',
            description:
              'Personal learning and portfolio concept featuring ongoing coding and lab experiments. Status: Work in progress.',
            stack: ['Coding', 'Lab Experiments', 'WIP'],
          },
          {
            title: 'SALTICOR — THE CYBER SPIDER',
            description:
              'Cybersecurity-themed technology organization and collaborative team identity. Role: AI & Innovation Associate.',
            stack: ['Collaboration', 'AI & Innovation'],
          },
        ],
        achievements: [
          {
            title: 'BuildSetu 2026 — Round 1 Selection',
            org: 'Selection',
            period: '2026',
          },
          {
            title: 'Myntra Campus Hackathon 2026',
            org: 'Registration',
            period: '2026',
            description: 'Registered with team "The Cyber Spider".',
          },
          {
            title: 'MyGov Campus Ambassador',
            org: 'Selection',
          },
          {
            title: 'LaunchED Campus Ambassador',
            org: 'Offer Accepted',
            period: 'December 2026',
          },
          {
            title: 'SIH Internal Hackathon — Team Leadership',
            org: 'Team Leader (6-member team)',
          },
        ],
        certifications: [
          { title: 'Google AI Essentials', org: 'Self-reported' },
          { title: 'Career Essentials in Generative AI — Microsoft & LinkedIn', org: 'Self-reported' },
          { title: 'Unstop Python Programming', org: 'Self-reported' },
          { title: 'HCL GUVI Microsoft Copilot', org: 'Self-reported' },
          { title: 'Infosys Springboard Microsoft Excel 2016', org: 'Self-reported' },
          { title: 'Vibe Coding Foundations', org: 'Self-reported' },
          { title: 'Canva-related certificate', org: 'Self-reported' },
          { title: 'Three OpenAI Academy course certificates', org: 'Reported · Self-reported' },
          { title: 'Nalanda Institute of Technology internal hackathon certificate', org: 'Self-reported' },
        ],
        experience: [],
        career_interests: [
          'Electrical Engineering',
          'Artificial Intelligence Workflows',
          'Rapid Prototyping',
          'Research & Documentation',
          'ashirbada.codes | Life Long Learner',
        ],
        social_links: {
          linkedin: 'https://www.linkedin.com/in/ashirbada-barik-a54455419/',
          github: 'https://github.com/ashirbadb663-debug',
          instagram: 'https://www.instagram.com/im_ashirbada_barik/',
        },
        approved_contact: '',
        is_public: true,
      }
    }
    if (m.id === 'SLC-F004') {
      return {
        member_id: m.id,
        full_name: 'Pratyush Swain',
        designation: m.designation,
        photo_url: m.photo,
        tagline: 'Code. Create. Innovate. Repeat.',
        bio: 'Pratyush Swain is a technology-focused student associated with SALTICOR — THE CYBER SPIDER. He is interested in coding, software development and exploring technology. Through collaborative work and continuous learning, he aims to strengthen his technical foundations and contribute to practical technology projects.',
        vision: '',
        philosophy: '',
        education: [{ title: 'Student', org: 'Nalanda Institute of Technology, Bhubaneswar' }],
        skills: ['Programming', 'Software Development', 'Web Development'],
        languages: [],
        tools: [],
        projects: [],
        achievements: [],
        certifications: [],
        experience: [],
        career_interests: ['Software Development', 'Technology'],
        social_links: {
          linkedin: 'https://www.linkedin.com/in/pratyush-swain-9a74b5433/',
          instagram: 'https://www.instagram.com/clexi_pratyush/',
        },
        approved_contact: '',
        is_public: true,
      }
    }
    if (m.id === 'SLC-F002') {
      return {
        member_id: m.id,
        full_name: 'Tejasmita Das',
        designation: m.designation,
        photo_url: m.photo,
        tagline: 'Think Secure. Build Resiliently. Innovate Fearlessly.',
        bio: 'Tejasmita Das is a core team member exploring programming, web development and cybersecurity foundations — including cloud security and AI in cybersecurity as learning areas.',
        vision: '',
        philosophy: '',
        education: [],
        skills: ['C Programming', 'Python Programming', 'Java', 'SQL', 'Web Development', 'Cybersecurity', 'Cloud Security', 'AI in Cybersecurity'],
        languages: [],
        tools: [],
        projects: [],
        achievements: [],
        certifications: [],
        experience: [],
        career_interests: ['Cybersecurity'],
        social_links: {},
        approved_contact: '',
        is_public: true,
      }
    }
    return {
      member_id: m.id,
      full_name: m.name,
      designation: m.designation,
      photo_url: m.photo,
      tagline: m.tagline,
      bio: m.bio,
      vision: m.vision,
      philosophy: m.philosophy ?? '',
      education: m.institution ? [{ title: m.year ?? 'Student', org: m.institution }] : [],
      skills: m.interests,
      languages: [],
      tools: [],
      projects: [],
      achievements: [],
      certifications: [],
      experience: [],
      career_interests: [],
      social_links: {},
      approved_contact: '',
      is_public: true,
    }
  })
}

export function mergePortfolioRecord(
  baseline: MemberPortfolioRecord,
  dbRow: Record<string, unknown> | undefined,
): MemberPortfolioRecord {
  if (!dbRow) return baseline
  const arr = (v: unknown): string[] =>
    Array.isArray(v) ? v.map(x => String(x).trim()).filter(Boolean) : []
  const objArr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : [])
  return {
    id: typeof dbRow.id === 'string' ? dbRow.id : undefined,
    member_id: String(dbRow.member_id ?? baseline.member_id),
    full_name: String(dbRow.full_name ?? baseline.full_name),
    designation: String(dbRow.designation ?? baseline.designation),
    photo_url:
      typeof dbRow.photo_url === 'string' && dbRow.photo_url.trim()
        ? dbRow.photo_url.trim()
        : baseline.photo_url,
    tagline: typeof dbRow.tagline === 'string' ? dbRow.tagline : baseline.tagline,
    bio: typeof dbRow.bio === 'string' && dbRow.bio.trim() ? dbRow.bio : baseline.bio,
    vision: typeof dbRow.vision === 'string' ? dbRow.vision : baseline.vision,
    philosophy: typeof dbRow.philosophy === 'string' ? dbRow.philosophy : baseline.philosophy,
    education: objArr<PortfolioEntry>(dbRow.education).length
      ? objArr<PortfolioEntry>(dbRow.education)
      : baseline.education,
    skills: arr(dbRow.skills).length ? arr(dbRow.skills) : baseline.skills,
    languages: arr(dbRow.languages),
    tools: arr(dbRow.tools),
    projects: objArr<PortfolioProject>(dbRow.projects),
    achievements: objArr<PortfolioEntry>(dbRow.achievements),
    certifications: objArr<PortfolioEntry>(dbRow.certifications),
    experience: objArr<PortfolioEntry>(dbRow.experience),
    career_interests: arr(dbRow.career_interests),
    social_links: sanitizeSocialLinks(dbRow.social_links),
    approved_contact: typeof dbRow.approved_contact === 'string' ? dbRow.approved_contact : '',
    is_public: typeof dbRow.is_public === 'boolean' ? dbRow.is_public : baseline.is_public,
  }
}
