import { AI_ML_CHALLENGES } from './aiMl'
import { CLOUD_LINUX_CHALLENGES } from './cloudLinux'
import { CYBERSECURITY_CHALLENGES } from './cybersecurity'
import { DATA_ANALYTICS_CHALLENGES } from './dataAnalytics'
import { DATABASES_SQL_CHALLENGES } from './databasesSql'
import { SOFTWARE_DEV_CHALLENGES } from './softwareDev'
import { TOPIC_DOMAINS, type TopicChallenge, type TopicDomain } from './types'

export { TOPIC_DOMAINS }
export type { TopicChallenge, TopicDomain, ChallengeMode, ValidationRule } from './types'

export const ALL_TOPIC_CHALLENGES: TopicChallenge[] = [
  ...DATA_ANALYTICS_CHALLENGES,
  ...SOFTWARE_DEV_CHALLENGES,
  ...CYBERSECURITY_CHALLENGES,
  ...AI_ML_CHALLENGES,
  ...DATABASES_SQL_CHALLENGES,
  ...CLOUD_LINUX_CHALLENGES,
]

export const TOPIC_TOOLS: string[] = Array.from(
  new Set(ALL_TOPIC_CHALLENGES.map(c => c.tool)),
).sort()

export function getChallengesByDomain(domain: TopicDomain): TopicChallenge[] {
  return ALL_TOPIC_CHALLENGES.filter(c => c.domain === domain)
}
