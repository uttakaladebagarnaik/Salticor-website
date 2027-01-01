export type LabsService = {
  slug: string
  category:
    | 'Website Development'
    | 'Application Development'
    | 'Custom Software'
    | 'Automation and AI'
    | 'Maintenance and Support'
  title: string
  summary: string
  deliverables: string[]
  scope: string
  useCases: string[]
  techOptions: string[]
}

export const LABS_SERVICES: LabsService[] = [
  {
    slug: 'website-development',
    category: 'Website Development',
    title: 'Website Development',
    summary: 'Fast, responsive business, portfolio, institutional, landing-page, and web application builds tailored to real goals.',
    deliverables: [
      'Responsive UI across desktop & mobile',
      'Clean SEO metadata & Open Graph setup',
      'Contact / enquiry form wiring',
      'Hosting & deployment guidance',
    ],
    scope: 'Custom frontends, landing pages, college websites, CMS integrations, and responsive SPAs. Pricing is quoted individually after requirement review.',
    useCases: ['Business websites', 'Portfolio websites', 'College & institutional sites', 'Landing pages', 'E-commerce & CMS websites'],
    techOptions: ['React', 'TypeScript', 'Vite', 'HTML/CSS', 'Supabase', 'Cloudflare Workers'],
  },
  {
    slug: 'application-development',
    category: 'Application Development',
    title: 'Application Development',
    summary: 'Progressive Web Apps, mobile-friendly business apps, internal organizational tools, and custom operational dashboards.',
    deliverables: [
      'Mobile-first Progressive Web App (PWA)',
      'Role-based views & authentication integration',
      'Interactive analytics & reporting dashboards',
      'Handover documentation',
    ],
    scope: 'Web-first PWAs and mobile-friendly internal applications engineered for low-cost maintenance and fast performance.',
    useCases: ['Progressive Web Apps', 'Business operations apps', 'Internal organizational portals', 'Custom dashboards'],
    techOptions: ['React', 'TypeScript', 'PWA', 'Supabase Auth & RLS', 'REST APIs'],
  },
  {
    slug: 'custom-software',
    category: 'Custom Software',
    title: 'Custom Software',
    summary: 'Purpose-built management portals for inventory, billing, students, events, CRM pipelines, and internal administration.',
    deliverables: [
      'Database schema design with access control',
      'Admin & operator dashboards',
      'CSV export & reporting workflows',
      'QA testing & deployment handover',
    ],
    scope: 'Tailored internal software designed around your exact workflow rather than bloated off-the-shelf templates.',
    useCases: ['Inventory & billing systems', 'Student management systems', 'Event management systems', 'CRM pipelines', 'Admin portals'],
    techOptions: ['PostgreSQL', 'Supabase', 'React', 'TypeScript', 'Python', 'Cloudflare Workers'],
  },
  {
    slug: 'automation-and-ai',
    category: 'Automation and AI',
    title: 'Automation & AI',
    summary: 'Practical workflow automation, API integrations, structured data processing, and responsible AI-assisted business features.',
    deliverables: [
      'Workflow & API integration scripts',
      'Data cleaning & analysis pipelines',
      'Document processing helpers',
      'Rate-limited server-side AI integration',
    ],
    scope: 'Focused automation and AI integration keeping API keys strictly server-side with transparent usage limits.',
    useCases: ['Workflow automation', 'AI-powered business features', 'Document processing', 'Data analysis', 'Custom API integrations'],
    techOptions: ['Python', 'Pandas', 'SQL', 'TypeScript', 'Cloudflare Workers', 'Gemini API'],
  },
  {
    slug: 'maintenance-and-support',
    category: 'Maintenance and Support',
    title: 'Maintenance & Support',
    summary: 'Ongoing bug fixes, security hygiene updates, performance optimization, hosting assistance, and configurable maintenance plans.',
    deliverables: [
      'Bug fixing & regression verification',
      'Dependency & security hygiene updates',
      'Performance & Core Web Vitals checks',
      'Deployment & hosting assistance',
    ],
    scope: 'Configurable maintenance agreements scoped per project. No response SLA is claimed unless explicitly written into an accepted agreement.',
    useCases: ['Website maintenance', 'Security updates', 'Bug fixing', 'Performance optimization', 'Hosting support'],
    techOptions: ['Git', 'Cloudflare', 'Supabase', 'Vite', 'Lighthouse'],
  },
]

export const LABS_PROCESS_STEPS = [
  { step: '01', title: 'Discovery & Requirements', desc: 'Understand client goals, users, constraints, and scope exclusions before quoting.' },
  { step: '02', title: 'Transparent Quotation', desc: 'Structured deliverables, milestones, timeline, and revision limits — zero hidden charges.' },
  { step: '03', title: 'Design & Development', desc: 'Iterative builds with responsive UI, database security, and clean documentation.' },
  { step: '04', title: 'QA, Review & Handover', desc: 'Testing, client milestone approval, deployment, and source-code ownership handover.' },
]

export const LABS_INDUSTRIES = [
  'Colleges & Student Organizations',
  'Local Businesses & Startups',
  'Coaching & Education Centers',
  'Retail & Service Teams',
  'Event Organizers & Communities',
  'Independent Founders & Creators',
]
