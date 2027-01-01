import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

const SITE_ORIGIN = 'https://salticor-website.uttakaladeba-codes.workers.dev'
const DEFAULT_OG_IMAGE = `${SITE_ORIGIN}/assets/visuals/hero-spider.jpg`

type SeoConfig = {
  title: string
  description: string
  robots: string
  canonical?: string
}

const STATIC_SEO: Record<string, SeoConfig> = {
  '/': {
    title: 'SALTICOR — The Cyber Spider | Technology Organization',
    description:
      'SALTICOR — The Cyber Spider. Five minds. One web. Zero limits. A student-led technology organization driven by cybersecurity, AI, software development and innovation.',
    robots: 'index, follow',
    canonical: `${SITE_ORIGIN}/`,
  },
  '/about': {
    title: 'About SALTICOR — The Cyber Spider',
    description:
      'Learn about SALTICOR, a student-led technology organization in Bhubaneswar focused on collaborative learning, cybersecurity, artificial intelligence and building real-world software.',
    robots: 'index, follow',
    canonical: `${SITE_ORIGIN}/about`,
  },
  '/leadership': {
    title: 'Leadership | SALTICOR — The Cyber Spider',
    description:
      'Meet the founder and leadership guiding SALTICOR — The Cyber Spider.',
    robots: 'index, follow',
    canonical: `${SITE_ORIGIN}/leadership`,
  },
  '/leadership/uttakaladeba-garnaik': {
    title: 'Uttakaladeba Garnaik — Founder & Team Leader | SALTICOR',
    description:
      'Official portfolio of Uttakaladeba Garnaik, Founder & Team Leader of SALTICOR — The Cyber Spider. Software development, cybersecurity, Linux and data analytics.',
    robots: 'index, follow',
    canonical: `${SITE_ORIGIN}/leadership/uttakaladeba-garnaik`,
  },
  '/members': {
    title: 'Members & Core Team | SALTICOR — The Cyber Spider',
    description:
      'Explore the approved public directory of SALTICOR members, engineers, cybersecurity learners and AI innovators.',
    robots: 'index, follow',
    canonical: `${SITE_ORIGIN}/members`,
  },
  '/team/ashirbada-barik': {
    title: 'Ashirbada Barik — AI & Innovation Associate | SALTICOR',
    description:
      'Public portfolio of Ashirbada Barik, AI & Innovation Associate at SALTICOR — The Cyber Spider. B.Tech Electrical Engineering, AI and emerging technologies.',
    robots: 'index, follow',
    canonical: `${SITE_ORIGIN}/team/ashirbada-barik`,
  },
  '/team/pratyush-swain': {
    title: 'Pratyush Swain — Software Development Associate | SALTICOR',
    description:
      'Public portfolio of Pratyush Swain, Software Development Associate at SALTICOR — The Cyber Spider. Software development, coding and web engineering.',
    robots: 'index, follow',
    canonical: `${SITE_ORIGIN}/team/pratyush-swain`,
  },
  '/team/tejasmita': {
    title: 'Tejasmita Das — Cybersecurity Associate | SALTICOR',
    description:
      'Public portfolio of Tejasmita Das, Cybersecurity Associate at SALTICOR — The Cyber Spider. Cybersecurity, cloud security, web development and AI in security.',
    robots: 'index, follow',
    canonical: `${SITE_ORIGIN}/team/tejasmita`,
  },
  '/departments': {
    title: 'Departments | SALTICOR — The Cyber Spider',
    description:
      'Discover SALTICOR technology departments: Software Development, Cybersecurity, AI & Machine Learning, Web & App Development, Research and Design.',
    robots: 'index, follow',
    canonical: `${SITE_ORIGIN}/departments`,
  },
  '/projects': {
    title: 'Projects | SALTICOR — The Cyber Spider',
    description:
      'Browse real software tools, cybersecurity platforms and technology projects built by SALTICOR members.',
    robots: 'index, follow',
    canonical: `${SITE_ORIGIN}/projects`,
  },
  '/achievements': {
    title: 'Achievements & Milestones | SALTICOR — The Cyber Spider',
    description:
      'View SALTICOR achievements, hackathon participations, certifications and organization milestones.',
    robots: 'index, follow',
    canonical: `${SITE_ORIGIN}/achievements`,
  },
  '/events': {
    title: 'Events & Workshops | SALTICOR — The Cyber Spider',
    description:
      'Stay updated on SALTICOR technical workshops, collaborative builds, hackathons and organization events.',
    robots: 'index, follow',
    canonical: `${SITE_ORIGIN}/events`,
  },
  '/join': {
    title: 'Join SALTICOR | Membership Application',
    description:
      'Apply to join SALTICOR — The Cyber Spider. Membership is reviewed and approved by the Founder.',
    robots: 'index, follow',
    canonical: `${SITE_ORIGIN}/join`,
  },
  '/contact': {
    title: 'Contact SALTICOR — The Cyber Spider',
    description:
      'Contact SALTICOR — The Cyber Spider via official email salticor.official@gmail.com or Instagram @salticor.official.',
    robots: 'index, follow',
    canonical: `${SITE_ORIGIN}/contact`,
  },
  '/verify': {
    title: 'Verify Member Identity | SALTICOR — The Cyber Spider',
    description:
      'Public identity verification portal for official SALTICOR membership credentials.',
    robots: 'index, follow',
    canonical: `${SITE_ORIGIN}/verify`,
  },
  '/verify-batch': {
    title: 'Bulk Verify | SALTICOR',
    description: 'Recruiter and campus bulk verification for SALTICOR Learner IDs.',
    robots: 'index, follow',
    canonical: `${SITE_ORIGIN}/verify-batch`,
  },
  '/leaderboard': {
    title: 'Leaderboard | SALTICOR',
    description: 'Public leaderboard of verified SALTICOR learners ranked by XP and integrity seal.',
    robots: 'index, follow',
    canonical: `${SITE_ORIGIN}/leaderboard`,
  },
  '/pricing': {
    title: 'Plans | SALTICOR',
    description: 'Affordable student-first packs and Pro Pass for SALTICOR learners.',
    robots: 'index, follow',
    canonical: `${SITE_ORIGIN}/pricing`,
  },
  '/practice': {
    title: 'Practice Arena | SALTICOR',
    description: 'DSA scratchpad, AI-Era DSA bank, and topic practice workspace for verified SALTICOR learners.',
    robots: 'noindex, nofollow',
  },
  '/ctf': {
    title: 'CTF Arena | SALTICOR',
    description: 'Defensive weekly mini-CTF missions and decoder toolkit for verified SALTICOR learners.',
    robots: 'noindex, nofollow',
  },
  '/terminal': {
    title: 'Terminal | SALTICOR',
    description: 'In-memory Linux and crypto learning terminal for verified SALTICOR learners.',
    robots: 'noindex, nofollow',
  },
  '/pro': {
    title: 'Career Hub | SALTICOR',
    description: 'Printable cheat-sheets, AI mock interviewer, resume reviewer, and verified transcript for SALTICOR learners.',
    robots: 'noindex, nofollow',
  },
  '/placement': {
    title: 'Placement Hub | SALTICOR',
    description: 'Free launch career, portfolio, interview, and recruiter verification hub for SALTICOR learners.',
    robots: 'index, follow',
    canonical: `${SITE_ORIGIN}/placement`,
  },
  '/squad-quiz': {
    title: 'Squad Quiz Builder | SALTICOR',
    description: 'Build and share zero-cost club or college tech quizzes via URL link.',
    robots: 'index, follow',
    canonical: `${SITE_ORIGIN}/squad-quiz`,
  },
  '/duel': {
    title: '1v1 Live Speed Duels | SALTICOR',
    description: 'Challenge friends to a timed 3-question Cyber, DSA, or Python/C/SQL battle.',
    robots: 'index, follow',
    canonical: `${SITE_ORIGIN}/duel`,
  },
  '/scam-check': {
    title: 'Scam & Phishing Link Check | SALTICOR',
    description: 'Free on-device scam SMS, fake job offer, and phishing URL checker with 1930 cybercrime helpline guidance.',
    robots: 'index, follow',
    canonical: `${SITE_ORIGIN}/scam-check`,
  },
  '/dashboard': {
    title: 'Learner Dashboard | SALTICOR',
    description: 'Daily mission, 12-week activity heatmap, skill progress, and weekly college sprints.',
    robots: 'index, follow',
    canonical: `${SITE_ORIGIN}/dashboard`,
  },
  '/roadmaps': {
    title: 'Roadmaps & Learning Paths | SALTICOR',
    description: 'Structured Beginner to Advanced roadmaps across Web Dev, Cybersecurity, DSA, Data/AI, Cloud & Career Engineering.',
    robots: 'index, follow',
    canonical: `${SITE_ORIGIN}/roadmaps`,
  },
  '/handbooks': {
    title: 'Handbooks & Tools Hub | SALTICOR',
    description: 'Printable A4 revision handbooks plus zero-login JSON, Base64/JWT, Regex, and Big-O tools.',
    robots: 'index, follow',
    canonical: `${SITE_ORIGIN}/handbooks`,
  },
  '/settings': {
    title: 'Workspace Settings | SALTICOR',
    description: 'Low-Data Mode, shared lab PC safety controls, and hint language preferences.',
    robots: 'noindex, nofollow',
  },
  '/learn': {
    title: 'Learning Hub | SALTICOR',
    description: 'Searchable multi-domain learning paths and printable A4 quick handbooks.',
    robots: 'index, follow',
    canonical: `${SITE_ORIGIN}/learn`,
  },
  '/missions': {
    title: 'Practical Skill Missions | SALTICOR',
    description: '18 hands-on debugging, SQL, security, web, DSA, and cloud proof-of-work labs.',
    robots: 'index, follow',
    canonical: `${SITE_ORIGIN}/missions`,
  },
  '/error-doctor': {
    title: 'Error Doctor | SALTICOR',
    description: 'Hint-first multi-domain error diagnosis for C, Python, JS/React, SQL, Linux & Git.',
    robots: 'index, follow',
    canonical: `${SITE_ORIGIN}/error-doctor`,
  },
  '/mistake-notebook': {
    title: 'Mistake Notebook | SALTICOR',
    description: 'Private spaced-revision mistake notebook (1, 3, 7, 14-day schedule).',
    robots: 'noindex, nofollow',
  },
}

const PRIVATE_PREFIXES = [
  '/admin',
  '/portal',
  '/dashboard',
  '/login',
  '/forgot-password',
  '/reset-password',
  '/invite',
]

function resolveSeo(pathname: string): SeoConfig {
  const normalized = pathname !== '/' ? pathname.replace(/\/+$/, '') : '/'

  if (PRIVATE_PREFIXES.some(prefix => normalized === prefix || normalized.startsWith(`${prefix}/`))) {
    return {
      title: 'Private Access | SALTICOR',
      description: 'Authenticated SALTICOR access portal.',
      robots: 'noindex, nofollow',
    }
  }

  // Tokenized QR verification and focus-mode exam pages must not be indexed by search engines
  if (
    normalized.startsWith('/verify/') ||
    normalized.startsWith('/verify-learner') ||
    normalized.startsWith('/exam/') ||
    normalized === '/learner-exam'
  ) {
    return {
      title: 'Credential Verification | SALTICOR',
      description: 'Live member credential verification.',
      robots: 'noindex, nofollow',
    }
  }

  if (STATIC_SEO[normalized]) {
    return STATIC_SEO[normalized]
  }

  if (normalized.startsWith('/u/')) {
    return {
      title: 'Public Proof-of-Work Profile | SALTICOR',
      description: 'Verified learner XP, Practice Arena, and CTF proof-of-work profile at SALTICOR.',
      robots: 'index, follow',
      canonical: `${SITE_ORIGIN}${normalized}`,
    }
  }

  if (normalized.startsWith('/members/') || normalized.startsWith('/portfolio/')) {
    return {
      title: 'Member Portfolio | SALTICOR — The Cyber Spider',
      description: 'Public member profile and portfolio at SALTICOR — The Cyber Spider.',
      robots: 'index, follow',
      canonical: `${SITE_ORIGIN}${normalized}`,
    }
  }

  if (normalized === '/labs/workspace' || normalized.startsWith('/client')) {
    return {
      title: normalized.startsWith('/client') ? 'Client Portal | SALTICOR Labs' : 'Team Workspace | SALTICOR Labs',
      description: 'Private workspace and client portal for SALTICOR Labs projects and quotations.',
      robots: 'noindex, nofollow',
    }
  }

  if (normalized === '/labs' || normalized.startsWith('/labs/')) {
    return {
      title: 'SALTICOR Labs — Software Development & Digital Solutions',
      description:
        'Student-led software engineering division building practical websites, applications, custom software, automation, and AI solutions.',
      robots: 'index, follow',
      canonical: `${SITE_ORIGIN}${normalized}`,
    }
  }

  if (normalized === '/community/settings' || normalized === '/community/notifications' || normalized === '/ambassadors/dashboard') {
    return {
      title: 'Community Workspace | SALTICOR',
      description: 'Private community preferences, notifications, and campus ambassador workspace.',
      robots: 'noindex, nofollow',
    }
  }

  if (normalized === '/community' || normalized.startsWith('/community/')) {
    return {
      title: 'SALTICOR Community — Student & Developer Network',
      description: 'Connect with student developers, join collaboration groups, and build real-world projects.',
      robots: 'index, follow',
      canonical: `${SITE_ORIGIN}${normalized}`,
    }
  }

  if (normalized === '/ambassadors' || normalized.startsWith('/ambassadors/')) {
    return {
      title: 'Campus Ambassador Program | SALTICOR',
      description: 'Lead responsible student technology initiatives and campus innovation with SALTICOR.',
      robots: 'index, follow',
      canonical: `${SITE_ORIGIN}${normalized}`,
    }
  }

  if (normalized === '/innovation' || normalized.startsWith('/innovation/')) {
    return {
      title: 'Innovation Lab & Incubator | SALTICOR',
      description: 'Real-world problem discovery, transparent idea evaluation, and student IP-safe product incubation.',
      robots: 'index, follow',
      canonical: `${SITE_ORIGIN}${normalized}`,
    }
  }

  if (normalized.startsWith('/admin/')) {
    return {
      title: 'Founder Command Center | SALTICOR OS',
      description: 'Authorized internal organization operating system for SALTICOR.',
      robots: 'noindex, nofollow',
    }
  }

  if (normalized === '/founder' || normalized.startsWith('/founder/')) {
    return {
      title: 'Uttakaladeba Garnaik — Founder Portfolio | SALTICOR',
      description:
        'Official portfolio of Uttakaladeba Garnaik, Founder & Team Leader of SALTICOR — software engineering, cybersecurity, and AI projects.',
      robots: 'index, follow',
      canonical: `${SITE_ORIGIN}${normalized}`,
    }
  }

  if (normalized === '/explore') {
    return {
      title: 'Explore SALTICOR Ecosystem — Feature Directory',
      description: 'Discover all learning, career, competition, Labs, community, and innovation tools in one verified directory.',
      robots: 'index, follow',
      canonical: `${SITE_ORIGIN}/explore`,
    }
  }

  return {
    title: 'Page Not Found | SALTICOR',
    description: 'The requested page could not be found on SALTICOR.',
    robots: 'noindex, follow',
  }
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

function upsertCanonical(href?: string) {
  let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (!href) {
    if (link) link.remove()
    return
  }
  if (!link) {
    link = document.createElement('link')
    link.setAttribute('rel', 'canonical')
    document.head.appendChild(link)
  }
  link.setAttribute('href', href)
}

export function RouteSeo() {
  const { pathname } = useLocation()

  useEffect(() => {
    const seo = resolveSeo(pathname)
    document.title = seo.title
    upsertMeta('name', 'description', seo.description)
    upsertMeta('name', 'robots', seo.robots)
    upsertMeta('property', 'og:title', seo.title)
    upsertMeta('property', 'og:description', seo.description)
    upsertMeta('property', 'og:url', seo.canonical ?? `${SITE_ORIGIN}${pathname}`)
    upsertMeta('property', 'og:image', DEFAULT_OG_IMAGE)
    upsertMeta('name', 'twitter:title', seo.title)
    upsertMeta('name', 'twitter:description', seo.description)
    upsertMeta('name', 'twitter:image', DEFAULT_OG_IMAGE)
    upsertCanonical(seo.canonical)
  }, [pathname])

  return null
}
