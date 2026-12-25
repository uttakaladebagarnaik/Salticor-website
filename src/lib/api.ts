const PRODUCTION_API_URL = 'https://salticor-api.uttakaladeba-codes.workers.dev'
const PRODUCTION_SITE_HOST = 'salticor-website.uttakaladeba-codes.workers.dev'

/**
 * Shared Cloudflare Worker API base URL resolver.
 * Uses VITE_API_URL when configured, and falls back to the canonical production
 * API origin only when running on the deployed production frontend host.
 */
export function getApiBase(): string {
  const raw = (import.meta.env.VITE_API_URL as string | undefined)?.trim() ?? ''
  if (raw) return raw.replace(/\/+$/, '')
  if (typeof window !== 'undefined' && window.location.hostname === PRODUCTION_SITE_HOST) {
    return PRODUCTION_API_URL
  }
  return ''
}
