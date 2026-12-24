import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
export const siteUrl = import.meta.env.VITE_SITE_URL as string | undefined

export const configured = Boolean(url && key)
export const supabase = configured ? createClient(url!, key!) : null

export type Member = {
  id?: string
  member_id: string
  full_name: string
  email?: string | null
  contact_number?: string | null
  designation: string
  membership_type: string
  institution: string | null
  department: string | null
  skills: string[] | null
  bio: string | null
  linkedin_url: string | null
  github_url: string | null
  portfolio_url: string | null
  avatar_url: string | null
  joined_at: string | null
  status: 'active' | 'pending' | 'suspended' | 'expired' | 'revoked'
}

export type Application = {
  id: string
  full_name: string
  email: string
  college: string
  course: string
  current_year: string
  technical_interests: string[]
  skills: string[]
  status: string
  created_at: string
}
