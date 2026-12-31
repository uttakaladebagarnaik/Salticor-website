export type RoadmapLevel = 'Beginner' | 'Intermediate' | 'Advanced'

export type RoadmapResource = {
  label: string
  url: string
}

export type RoadmapStage = {
  id: string
  level: RoadmapLevel
  title: string
  estimatedMin: number
  summary: string
  hinglish: string
  odia: string
  tools: string[]
  snippetTitle: string
  snippet: string
  taskTitle: string
  taskLink: string
  resources: RoadmapResource[]
}

export type RoadmapDomain = {
  id: string
  prefix: string
  title: string
  shortLabel: string
  tagline: string
  accent: string
  stages: RoadmapStage[]
}
