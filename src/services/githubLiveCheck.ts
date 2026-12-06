import type { GuildPerson, GuildQuest, QuestStatus } from '../types/guild'

export interface LiveQuestPatch {
  state: 'open' | 'closed'
  status: QuestStatus
  assignees: GuildPerson[]
  labels: string[]
  comments: number
  updatedAt: string
}

interface GitHubIssueApiResponse {
  state?: string
  assignees?: Array<{
    login?: string
    avatar_url?: string
    html_url?: string
  }>
  labels?: Array<string | { name?: string }>
  comments?: number
  updated_at?: string
}

const CACHE_TTL_MS = 45_000
const FALLBACK_COOLDOWN_MS = 5 * 60 * 1000

const liveCache = new Map<string, { patch: LiveQuestPatch; fetchedAt: number }>()
let rateLimitedUntil = 0

const CLAIMED_LABELS = new Set(['status: claimed', '状态: 开发中'])
const BLOCKED_LABELS = new Set(['status: blocked', 'status: discussing', '状态: 阻塞', '状态: 待讨论', 'blocked'])

function inferLiveStatus(state: 'open' | 'closed', labels: string[], assignees: GuildPerson[]): QuestStatus {
  if (state === 'closed') return 'done'
  const lower = labels.map((lb) => lb.toLowerCase())
  if (lower.some((lb) => BLOCKED_LABELS.has(lb))) return 'blocked'
  if (assignees.length > 0 || lower.some((lb) => CLAIMED_LABELS.has(lb))) return 'claimed'
  return 'available'
}

/**
 * Silently checks the latest public GitHub Issue state, assignees, and labels.
 * Returns null on rate-limit, network error, or invalid repo so callers fall back
 * seamlessly to the static snapshot without blocking the UI.
 */
export async function verifyQuestLiveStatus(
  quest: Pick<GuildQuest, 'id' | 'repo' | 'number'>,
  signal?: AbortSignal,
): Promise<LiveQuestPatch | null> {
  if (!quest.repo || !quest.repo.includes('/') || !Number.isFinite(quest.number)) {
    return null
  }

  const now = Date.now()
  const cached = liveCache.get(quest.id)
  if (cached && now - cached.fetchedAt < CACHE_TTL_MS) {
    return cached.patch
  }

  if (now < rateLimitedUntil) {
    return null
  }

  const [owner, repoName] = quest.repo.split('/')
  const url = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/issues/${quest.number}`

  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/vnd.github+json',
      },
      cache: 'no-store',
      signal,
    })

    if (res.status === 403 || res.status === 429) {
      const remaining = res.headers.get('x-ratelimit-remaining')
      const resetSec = Number(res.headers.get('x-ratelimit-reset'))
      if (res.status === 429 || remaining === '0') {
        rateLimitedUntil =
          Number.isFinite(resetSec) && resetSec > 0 ? resetSec * 1000 : now + FALLBACK_COOLDOWN_MS
      }
      return null
    }

    if (!res.ok) {
      return null
    }

    const data = (await res.json()) as GitHubIssueApiResponse
    if (!data || typeof data !== 'object') {
      return null
    }

    const state: 'open' | 'closed' = data.state === 'closed' ? 'closed' : 'open'
    const assignees: GuildPerson[] = (Array.isArray(data.assignees) ? data.assignees : [])
      .filter((a): a is { login: string; avatar_url?: string; html_url?: string } => Boolean(a?.login))
      .map((a) => ({
        login: a.login,
        avatarUrl: a.avatar_url || `https://github.com/${a.login}.png?size=96`,
        url: a.html_url || `https://github.com/${a.login}`,
      }))

    const labels = (Array.isArray(data.labels) ? data.labels : [])
      .map((lb) => (typeof lb === 'string' ? lb : lb?.name || ''))
      .filter(Boolean)

    const patch: LiveQuestPatch = {
      state,
      status: inferLiveStatus(state, labels, assignees),
      assignees,
      labels,
      comments: typeof data.comments === 'number' ? data.comments : 0,
      updatedAt: typeof data.updated_at === 'string' ? data.updated_at : new Date().toISOString(),
    }

    liveCache.set(quest.id, { patch, fetchedAt: Date.now() })
    return patch
  } catch {
    // AbortError or offline/CORS/network failure -> silent fallback to static snapshot
    return null
  }
}
