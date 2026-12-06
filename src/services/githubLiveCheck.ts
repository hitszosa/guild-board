import type {
  ActivityStatus,
  DifficultyLevel,
  GuildPerson,
  GuildProject,
  GuildQuest,
  OrgSnapshot,
  QuestStatus,
} from '../types/guild'

export interface LiveQuestPatch {
  state: 'open' | 'closed'
  status: QuestStatus
  assignees: GuildPerson[]
  completedBy?: GuildPerson | null
  labels: string[]
  comments: number
  updatedAt: string
}

export interface LiveOrgSyncResult {
  projects: GuildProject[]
  quests?: GuildQuest[]
  addedCount: number
  syncedAt: string
}

export interface LiveRepoDetailsResult {
  projectId: string
  quests: GuildQuest[]
  maintainers: GuildPerson[]
}

interface GitHubIssueApiResponse {
  number?: number
  title?: string
  body?: string | null
  html_url?: string
  state?: string
  pull_request?: unknown
  assignees?: Array<{
    login?: string
    avatar_url?: string
    html_url?: string
  }>
  closed_by?: {
    login?: string
    avatar_url?: string
    html_url?: string
  } | null
  labels?: Array<string | { name?: string }>
  comments?: number
  created_at?: string
  updated_at?: string
}

interface GitHubRepoApiResponse {
  name: string
  full_name: string
  description: string | null
  html_url: string
  homepage: string | null
  language: string | null
  topics?: string[]
  stargazers_count: number
  forks_count: number
  open_issues_count: number
  pushed_at: string | null
  archived: boolean
  fork: boolean
  has_pages?: boolean
}

interface GitHubContributorApiResponse {
  login?: string
  avatar_url?: string
  html_url?: string
}

interface GitHubSearchIssuesResponse {
  total_count?: number
  items?: Array<GitHubIssueApiResponse & { repository_url?: string }>
}

interface TaskDockSnapshotResponse {
  governance?: {
    claimCommands?: string[]
  }
  agent?: {
    guideFiles?: string[]
    prTemplate?: string
    defaultVerifyCmd?: string
  }
  tasks?: Array<{
    number?: number
    repo?: string
    repoShort?: string
    kind?: string
    title?: string
    rawTitle?: string
    url?: string
    commentUrl?: string
    state?: string
    status?: string
    difficulty?: string
    track?: string
    summary?: string
    goal?: string
    entries?: string[]
    checklist?: string[]
    verifyCmd?: string
    labels?: string[]
    assignees?: Array<{ login?: string; avatarUrl?: string; url?: string }>
    comments?: number
    createdAt?: string
    updatedAt?: string
  }>
}

function normalizeLiveTaskDockTask(
  task: NonNullable<TaskDockSnapshotResponse['tasks']>[number],
  project: GuildProject,
  td: TaskDockSnapshotResponse,
): GuildQuest | null {
  if (!task || !Number.isFinite(task.number)) return null
  const num = Number(task.number)
  const repo = task.repo || project.fullName
  const url = task.url || `https://github.com/${repo}/issues/${num}`
  const claimCommand = td.governance?.claimCommands?.[0] || '/认领'
  const status: QuestStatus =
    task.status === 'available' || task.status === 'claimed' || task.status === 'blocked' || task.status === 'done'
      ? task.status
      : task.state === 'closed'
        ? 'done'
        : 'available'
  const difficulty: DifficultyLevel =
    task.difficulty === 'good-first' || task.difficulty === 'standard' || task.difficulty === 'advanced'
      ? task.difficulty
      : 'standard'

  return {
    id: `${project.fullName}#${num}`,
    number: num,
    repo: project.fullName,
    repoShort: task.repoShort || project.name,
    projectName: project.displayName,
    source: 'taskdock',
    kind: task.kind === 'bug' ? 'bug' : 'task',
    title: String(task.title || task.rawTitle || `Issue #${num}`),
    url,
    commentUrl: task.commentUrl || `${url}#issuecomment-new`,
    state: task.state === 'closed' ? 'closed' : 'open',
    status,
    difficulty,
    track: String(task.track || 'general'),
    summary: String(task.summary || task.goal || ''),
    goal: String(task.goal || task.summary || ''),
    entries: Array.isArray(task.entries) ? task.entries.map(String) : [],
    checklist: Array.isArray(task.checklist) ? task.checklist.map(String) : [],
    verifyCmd: String(task.verifyCmd || td.agent?.defaultVerifyCmd || ''),
    labels: Array.isArray(task.labels) ? task.labels.map(String) : [],
    assignees: Array.isArray(task.assignees)
      ? task.assignees
          .filter((a): a is { login: string; avatarUrl?: string; url?: string } => Boolean(a?.login))
          .map((a) => ({
            login: a.login,
            avatarUrl: a.avatarUrl || `https://github.com/${a.login}.png?size=96`,
            url: a.url || `https://github.com/${a.login}`,
          }))
      : [],
    comments: Number(task.comments || 0),
    createdAt: String(task.createdAt || new Date().toISOString()),
    updatedAt: String(task.updatedAt || new Date().toISOString()),
    claimCommand,
    agent: {
      guideFiles: Array.isArray(td.agent?.guideFiles) ? td.agent.guideFiles : ['AGENTS.md', 'CONTRIBUTING.md'],
      prTemplate: String(td.agent?.prTemplate || '.github/pull_request_template.md'),
      defaultVerifyCmd: String(td.agent?.defaultVerifyCmd || ''),
    },
  }
}

async function fetchLiveTaskDockQuests(
  projects: GuildProject[],
  signal?: AbortSignal,
): Promise<Map<string, GuildQuest[]>> {
  const result = new Map<string, GuildQuest[]>()
  const tdProjects = projects.filter((p) => p.taskdock.enabled && p.taskdock.snapshotUrl)
  if (tdProjects.length === 0) return result

  await Promise.all(
    tdProjects.map(async (project) => {
      const url = project.taskdock.snapshotUrl
      if (!url) return
      try {
        const res = await fetch(url, { cache: 'no-store', signal })
        if (!res.ok) return
        const data = (await res.json()) as TaskDockSnapshotResponse
        if (!data || !Array.isArray(data.tasks)) return
        const quests = data.tasks
          .map((t) => normalizeLiveTaskDockTask(t, project, data))
          .filter((q): q is GuildQuest => Boolean(q))
        result.set(project.fullName.toLowerCase(), quests)
      } catch {
        // ignore CORS/network errors silently
      }
    }),
  )
  return result
}

const CACHE_TTL_MS = 45_000
const ORG_CACHE_TTL_MS = 60_000
const FALLBACK_COOLDOWN_MS = 5 * 60 * 1000

const liveCache = new Map<string, { patch: LiveQuestPatch; fetchedAt: number }>()
const repoDetailsCache = new Map<string, { data: LiveRepoDetailsResult; fetchedAt: number }>()
let lastOrgSync: {
  org: string
  repos: GitHubRepoApiResponse[]
  openIssues: Array<GitHubIssueApiResponse & { repository_url?: string }> | null
  openIssuesComplete: boolean
  fetchedAt: number
} | null = null
let rateLimitedUntil = 0

const CLAIMED_LABELS = new Set(['status: claimed', '状态: 开发中'])
const BLOCKED_LABELS = new Set(['status: blocked', 'status: discussing', '状态: 阻塞', '状态: 待讨论', 'blocked'])

const QUEST_STATUS_ORDER: Record<QuestStatus, number> = {
  available: 0,
  claimed: 1,
  blocked: 2,
  done: 3,
}

export function compareQuestsByPriority(a: GuildQuest, b: GuildQuest): number {
  const rankA = a.state === 'closed' ? 3 : (QUEST_STATUS_ORDER[a.status] ?? 9)
  const rankB = b.state === 'closed' ? 3 : (QUEST_STATUS_ORDER[b.status] ?? 9)
  if (rankA !== rankB) return rankA - rankB
  return Date.parse(b.updatedAt || '0') - Date.parse(a.updatedAt || '0')
}

function handleRateLimitHeaders(res: Response, now: number): boolean {
  if (res.status !== 403 && res.status !== 429) return false
  const remaining = res.headers.get('x-ratelimit-remaining')
  const resetSec = Number(res.headers.get('x-ratelimit-reset'))
  if (res.status === 429 || remaining === '0') {
    rateLimitedUntil =
      Number.isFinite(resetSec) && resetSec > 0 ? resetSec * 1000 : now + FALLBACK_COOLDOWN_MS
  }
  return true
}

function inferLiveStatus(state: 'open' | 'closed', labels: string[], assignees: GuildPerson[]): QuestStatus {
  if (state === 'closed') return 'done'
  const lower = labels.map((lb) => lb.toLowerCase())
  if (lower.some((lb) => BLOCKED_LABELS.has(lb))) return 'blocked'
  if (assignees.length > 0 || lower.some((lb) => CLAIMED_LABELS.has(lb))) return 'claimed'
  return 'available'
}

function classifyLiveActivity(pushedAt: string | null, archived: boolean): ActivityStatus {
  if (archived) return 'archived'
  if (!pushedAt) return 'dormant'
  const diffDays = (Date.now() - Date.parse(pushedAt)) / (1000 * 60 * 60 * 24)
  if (Number.isNaN(diffDays)) return 'dormant'
  if (diffDays <= 60) return 'active'
  if (diffDays <= 180) return 'steady'
  return 'dormant'
}

function normalizeLiveIssue(
  issue: GitHubIssueApiResponse,
  project: GuildProject,
  goodFirstLabels: string[],
): GuildQuest | null {
  if (!issue.number || !issue.html_url || issue.pull_request) return null
  const labels = (Array.isArray(issue.labels) ? issue.labels : [])
    .map((lb) => (typeof lb === 'string' ? lb : lb?.name || ''))
    .filter(Boolean)
  const lower = labels.map((lb) => lb.toLowerCase())
  const gfSet = new Set(goodFirstLabels.map((l) => l.toLowerCase()))

  const assignees: GuildPerson[] = (Array.isArray(issue.assignees) ? issue.assignees : [])
    .filter((a): a is { login: string; avatar_url?: string; html_url?: string } => Boolean(a?.login))
    .map((a) => ({
      login: a.login,
      avatarUrl: a.avatar_url || `https://github.com/${a.login}.png?size=96`,
      url: a.html_url || `https://github.com/${a.login}`,
    }))

  const state: 'open' | 'closed' = issue.state === 'closed' ? 'closed' : 'open'
  let difficulty: DifficultyLevel = 'standard'
  if (lower.some((l) => gfSet.has(l) || l.includes('good first') || l.includes('新手'))) {
    difficulty = 'good-first'
  } else if (lower.some((l) => l.includes('advanced') || l.includes('hard') || l.includes('进阶'))) {
    difficulty = 'advanced'
  }

  const cleanBody = String(issue.body || '').replace(/\r\n/g, '\n').trim()
  const summary =
    cleanBody
      .split('\n')
      .find((line) => line.trim() && !line.trim().startsWith('#'))
      ?.slice(0, 160) || ''

  return {
    id: `${project.fullName}#${issue.number}`,
    number: issue.number,
    repo: project.fullName,
    repoShort: project.name,
    projectName: project.displayName,
    source: 'github-issue',
    kind: lower.includes('bug') ? 'bug' : 'task',
    title: issue.title || `Issue #${issue.number}`,
    url: issue.html_url,
    commentUrl: `${issue.html_url}#issuecomment-new`,
    state,
    status: inferLiveStatus(state, labels, assignees),
    difficulty,
    track: 'general',
    summary,
    goal: cleanBody.slice(0, 600),
    entries: [],
    checklist: [],
    verifyCmd: '',
    labels,
    assignees,
    comments: typeof issue.comments === 'number' ? issue.comments : 0,
    createdAt: issue.created_at || new Date().toISOString(),
    updatedAt: issue.updated_at || new Date().toISOString(),
    claimCommand: '你好，我想认领这个 Issue！',
    agent: {
      guideFiles: ['README.md', 'CONTRIBUTING.md'],
      prTemplate: '.github/pull_request_template.md',
      defaultVerifyCmd: '',
    },
  }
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

    if (handleRateLimitHeaders(res, now) || !res.ok) {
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

    const closedBy: GuildPerson | null =
      state === 'closed' && data.closed_by?.login
        ? {
            login: data.closed_by.login,
            avatarUrl: data.closed_by.avatar_url || `https://github.com/${data.closed_by.login}.png?size=96`,
            url: data.closed_by.html_url || `https://github.com/${data.closed_by.login}`,
          }
        : null

    const patch: LiveQuestPatch = {
      state,
      status: inferLiveStatus(state, labels, assignees),
      assignees,
      completedBy: closedBy,
      labels,
      comments: typeof data.comments === 'number' ? data.comments : 0,
      updatedAt: typeof data.updated_at === 'string' ? data.updated_at : new Date().toISOString(),
    }

    liveCache.set(quest.id, { patch, fetchedAt: Date.now() })
    return patch
  } catch {
    return null
  }
}

/**
 * Single-request live Org repo check: immediately surfaces newly transferred/created repos
 * and refreshes stars, open issue counts, and recent push times without a backend server.
 */
export async function syncOrgReposLive(
  snapshot: OrgSnapshot,
  options: { force?: boolean; signal?: AbortSignal } = {},
): Promise<LiveOrgSyncResult | null> {
  const org = snapshot.guild?.org
  if (!org || snapshot.mode === 'demo') return null

  const now = Date.now()

  let liveRepos: GitHubRepoApiResponse[] = []
  let liveOpenIssues: Array<GitHubIssueApiResponse & { repository_url?: string }> | null = null
  let openIssuesComplete = false

  const liveTaskDockPromise = fetchLiveTaskDockQuests(snapshot.projects, options.signal)

  if (now < rateLimitedUntil) {
    // Skip GitHub API calls while cooling down, but still refresh zero-quota TaskDock snapshots
    liveRepos = []
  } else if (!options.force && lastOrgSync && lastOrgSync.org === org && now - lastOrgSync.fetchedAt < ORG_CACHE_TTL_MS) {
    liveRepos = lastOrgSync.repos
    liveOpenIssues = lastOrgSync.openIssues
    openIssuesComplete = lastOrgSync.openIssuesComplete
  } else {
    try {
      const headers = { Accept: 'application/vnd.github+json' }
      const [reposRes, issuesRes] = await Promise.all([
        fetch(
          `https://api.github.com/orgs/${encodeURIComponent(org)}/repos?type=public&sort=pushed&per_page=100`,
          { method: 'GET', headers, cache: 'no-store', signal: options.signal },
        ),
        fetch(
          `https://api.github.com/search/issues?q=${encodeURIComponent(`org:${org} is:issue is:open`)}&sort=updated&order=desc&per_page=100`,
          { method: 'GET', headers, cache: 'no-store', signal: options.signal },
        ).catch(() => null),
      ])

      if (handleRateLimitHeaders(reposRes, now) || !reposRes.ok) {
        liveRepos = []
      } else {
        const data = (await reposRes.json()) as GitHubRepoApiResponse[]
        liveRepos = Array.isArray(data) ? data : []
      }

      if (issuesRes) {
        if (!handleRateLimitHeaders(issuesRes, now) && issuesRes.ok) {
          const searchData = (await issuesRes.json()) as GitHubSearchIssuesResponse
          if (Array.isArray(searchData.items)) {
            liveOpenIssues = searchData.items
            openIssuesComplete =
              typeof searchData.total_count === 'number' && searchData.total_count <= searchData.items.length
          }
        }
      }

      if (liveRepos.length > 0) {
        lastOrgSync = {
          org,
          repos: liveRepos,
          openIssues: liveOpenIssues,
          openIssuesComplete,
          fetchedAt: Date.now(),
        }
      }
    } catch {
      liveRepos = []
    }
  }

  const liveTaskDockByRepo = await liveTaskDockPromise
  if (liveRepos.length === 0 && liveTaskDockByRepo.size === 0 && !liveOpenIssues) {
    return null
  }

  const discovery = snapshot.discovery || {
    includeForks: false,
    includeArchived: false,
    excludeRepos: ['.github', 'core-meeting', 'mirrors-news', 'wanted', 'stickers-next', 'hitsz-services', 'osa-guild-board'],
    goodFirstLabels: ['good first issue', '难度: 新手友好'],
  }
  const excludeSet = new Set(discovery.excludeRepos.map((r) => r.toLowerCase()))
  const existingMap = new Map(snapshot.projects.map((p) => [p.fullName.toLowerCase(), p]))
  const seenKeys = new Set<string>()
  const merged: GuildProject[] = []
  let addedCount = 0

  for (const repo of liveRepos) {
    const shortLower = repo.name.toLowerCase()
    const fullLower = repo.full_name.toLowerCase()
    if (excludeSet.has(shortLower) || excludeSet.has(fullLower)) continue
    if (!discovery.includeForks && repo.fork) continue
    if (!discovery.includeArchived && repo.archived) continue

    seenKeys.add(fullLower)
    const activityStatus = classifyLiveActivity(repo.pushed_at, repo.archived)
    const liveTech = Array.from(
      new Set([...(repo.language ? [repo.language] : []), ...(Array.isArray(repo.topics) ? repo.topics.slice(0, 4) : [])]),
    )

    const existing = existingMap.get(fullLower)
    if (existing) {
      merged.push({
        ...existing,
        stars: repo.stargazers_count,
        forks: repo.forks_count,
        openIssues: repo.open_issues_count,
        lastPushedAt: repo.pushed_at || existing.lastPushedAt,
        activityStatus,
        techStack: liveTech.length > 0 ? liveTech : existing.techStack,
        description: existing.description || repo.description || '开源技术协会项目，欢迎查看仓库 README 了解详情。',
      })
    } else {
      addedCount += 1
      merged.push({
        id: repo.full_name,
        name: repo.name,
        displayName: repo.name,
        fullName: repo.full_name,
        description: repo.description || '刚刚同步到组织的新项目，点击查看详情或前往仓库了解。',
        url: repo.html_url,
        homepageUrl: repo.homepage || `${repo.html_url}#readme`,
        category: '开源项目',
        techStack: liveTech,
        stars: repo.stargazers_count,
        forks: repo.forks_count,
        openIssues: repo.open_issues_count,
        lastPushedAt: repo.pushed_at,
        activityStatus,
        pinned: false,
        recruiting: activityStatus === 'active',
        difficulty: 'standard',
        seekingRoles: [],
        joinChannel: null,
        maintainers: [],
        liveDiscovered: true,
        taskdock: {
          enabled: false,
          snapshotUrl: null,
        },
        questStats: {
          total: repo.open_issues_count,
          available: repo.open_issues_count,
          claimed: 0,
          goodFirst: 0,
        },
      })
    }
  }

  // Keep existing projects when liveRepos fetch fell back (e.g., rate-limited), or keep external overrides
  if (liveRepos.length === 0) {
    merged.push(...snapshot.projects)
  } else {
    for (const p of snapshot.projects) {
      const key = p.fullName.toLowerCase()
      if (!seenKeys.has(key) && !key.startsWith(`${org.toLowerCase()}/`)) {
        merged.push(p)
      }
    }
  }

  merged.sort(
    (a, b) =>
      Number(b.pinned) - Number(a.pinned) ||
      Number(Boolean(b.liveDiscovered)) - Number(Boolean(a.liveDiscovered)) ||
      Date.parse(b.lastPushedAt || '0') - Date.parse(a.lastPushedAt || '0'),
  )

  // Merge fresh TaskDock snapshots + org-wide live open issues so new tasks appear immediately
  let mergedQuests: GuildQuest[] | undefined
  if (liveOpenIssues || liveTaskDockByRepo.size > 0) {
    const projectByRepo = new Map(merged.map((p) => [p.fullName.toLowerCase(), p]))
    const liveIssueById = new Map<string, { item: GitHubIssueApiResponse; repoFullName: string }>()
    for (const item of liveOpenIssues || []) {
      if (!item.number || item.pull_request) continue
      const match = String(item.repository_url || '').match(/\/repos\/([^/]+\/[^/]+)$/)
      if (!match) continue
      const repoFullName = match[1]
      if (!projectByRepo.has(repoFullName.toLowerCase())) continue
      liveIssueById.set(`${repoFullName.toLowerCase()}#${item.number}`, { item, repoFullName })
    }

    // Start from fresh TaskDock tasks for repos that returned a live community-data.json,
    // preserving completedBy enriched from static snapshots when TaskDock JSON has no assignee
    const prevById = new Map(snapshot.quests.map((q) => [q.id.toLowerCase(), q]))
    const baseQuests: GuildQuest[] = []
    for (const tdQuests of liveTaskDockByRepo.values()) {
      for (const tq of tdQuests) {
        const prev = prevById.get(tq.id.toLowerCase())
        baseQuests.push(prev?.completedBy && !tq.completedBy ? { ...tq, completedBy: prev.completedBy } : tq)
      }
    }
    for (const existing of snapshot.quests) {
      if (liveTaskDockByRepo.has(existing.repo.toLowerCase())) continue
      baseQuests.push(existing)
    }

    const updatedQuests: GuildQuest[] = []
    const seenQuestIds = new Set<string>()
    const gfLabels = discovery.goodFirstLabels || ['good first issue', '难度: 新手友好']

    for (const existing of baseQuests) {
      const key = existing.id.toLowerCase()
      const project = projectByRepo.get(existing.repo.toLowerCase())
      if (!project) continue
      seenQuestIds.add(key)

      const liveHit = liveIssueById.get(key)
      if (liveHit) {
        const parsed = normalizeLiveIssue(liveHit.item, project, gfLabels)
        if (parsed) {
          updatedQuests.push({
            ...existing,
            state: 'open',
            status: parsed.status,
            difficulty: existing.source === 'taskdock' ? existing.difficulty : parsed.difficulty,
            assignees: parsed.assignees,
            labels: parsed.labels,
            comments: parsed.comments,
            updatedAt: parsed.updatedAt,
          })
          continue
        }
      } else if (
        openIssuesComplete &&
        existing.state === 'open' &&
        existing.repo.toLowerCase().startsWith(`${org.toLowerCase()}/`)
      ) {
        updatedQuests.push({
          ...existing,
          state: 'closed',
          status: 'done',
        })
        continue
      }

      updatedQuests.push(existing)
    }

    // Also include newly opened issues (including brand-new TaskDock tasks before community-data.json rebuilds)
    for (const [key, { item, repoFullName }] of liveIssueById.entries()) {
      if (seenQuestIds.has(key)) continue
      const project = projectByRepo.get(repoFullName.toLowerCase())
      if (!project) continue
      if (project.taskdock.enabled) {
        const title = String(item.title || '')
        const lbs = (Array.isArray(item.labels) ? item.labels : [])
          .map((lb) => (typeof lb === 'string' ? lb : lb?.name || '').toLowerCase())
        const hasTaskSignal =
          title.startsWith('[Task]') ||
          title.startsWith('[task]') ||
          title.startsWith('[任务]') ||
          lbs.some((l) => l.includes('good first') || l.includes('available') || l.includes('help wanted') || l.startsWith('track:') || l === 'bug')
        if (!hasTaskSignal) continue
      }
      const created = normalizeLiveIssue(item, project, gfLabels)
      if (created) updatedQuests.push(created)
    }

    updatedQuests.sort(compareQuestsByPriority)
    mergedQuests = updatedQuests

    // Recompute per-project questStats accurately from merged quests
    for (let i = 0; i < merged.length; i += 1) {
      const p = merged[i]
      const repoQuests = updatedQuests.filter((q) => q.repo.toLowerCase() === p.fullName.toLowerCase())
      const openQ = repoQuests.filter((q) => q.state === 'open')
      const availQ = openQ.filter((q) => q.status === 'available')
      const claimedQ = openQ.filter((q) => q.status === 'claimed')
      merged[i] = {
        ...p,
        questStats: {
          total: repoQuests.length,
          available: availQ.length,
          claimed: claimedQ.length,
          goodFirst: availQ.filter((q) => q.difficulty === 'good-first').length,
        },
      }
    }
  }

  return {
    projects: merged,
    quests: mergedQuests,
    addedCount,
    syncedAt: new Date().toISOString(),
  }
}

/**
 * On-demand live fetch for a newly discovered repo's open issues and maintainers
 * when the user opens its ProjectDetailModal.
 */
export async function fetchLiveRepoDetails(
  project: GuildProject,
  goodFirstLabels: string[],
  signal?: AbortSignal,
): Promise<LiveRepoDetailsResult | null> {
  const now = Date.now()
  const cached = repoDetailsCache.get(project.id)
  if (cached && now - cached.fetchedAt < CACHE_TTL_MS) {
    return cached.data
  }
  if (now < rateLimitedUntil || !project.fullName.includes('/')) return null

  const [owner, repoName] = project.fullName.split('/')
  const base = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}`
  const headers = { Accept: 'application/vnd.github+json' }

  try {
    const [issuesRes, contribRes] = await Promise.all([
      fetch(`${base}/issues?state=open&per_page=15`, { headers, cache: 'no-store', signal }),
      fetch(`${base}/contributors?per_page=4`, { headers, cache: 'no-store', signal }),
    ])

    if (handleRateLimitHeaders(issuesRes, now) || handleRateLimitHeaders(contribRes, now)) {
      return null
    }

    const issuesRaw = issuesRes.ok ? ((await issuesRes.json()) as GitHubIssueApiResponse[]) : []
    const contribRaw = contribRes.ok ? ((await contribRes.json()) as GitHubContributorApiResponse[]) : []

    const quests = (Array.isArray(issuesRaw) ? issuesRaw : [])
      .map((it) => normalizeLiveIssue(it, project, goodFirstLabels))
      .filter((q): q is GuildQuest => Boolean(q))

    const maintainers: GuildPerson[] = (Array.isArray(contribRaw) ? contribRaw : [])
      .filter((c): c is { login: string; avatar_url?: string; html_url?: string } => Boolean(c?.login && !c.login.endsWith('[bot]')))
      .slice(0, 3)
      .map((c) => ({
        login: c.login,
        avatarUrl: c.avatar_url || `https://github.com/${c.login}.png?size=96`,
        url: c.html_url || `https://github.com/${c.login}`,
      }))

    const result: LiveRepoDetailsResult = {
      projectId: project.id,
      quests,
      maintainers,
    }
    repoDetailsCache.set(project.id, { data: result, fetchedAt: Date.now() })
    return result
  } catch {
    return null
  }
}
