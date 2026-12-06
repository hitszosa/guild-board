#!/usr/bin/env node
/**
 * Zero-dependency GitHub Org + TaskDock snapshot aggregator for OSA Guild Board.
 *
 * Usage:
 *   node scripts/sync-org.mjs --config projects.yml --output public/data/org-snapshot.json
 *   node scripts/sync-org.mjs --demo --output public/data/org-snapshot.json
 */

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseYaml } from './yaml-lite.mjs'

const DEFAULT_CONFIG = 'projects.yml'
const DEFAULT_OUTPUT = path.join('public', 'data', 'org-snapshot.json')

export function classifyActivity(pushedAtIso, archived, thresholds = { activeDays: 45, dormantDays: 150 }, nowMs = Date.now()) {
  if (archived) return 'archived'
  if (!pushedAtIso) return 'dormant'
  const diffDays = (nowMs - Date.parse(pushedAtIso)) / (1000 * 60 * 60 * 24)
  if (Number.isNaN(diffDays)) return 'dormant'
  if (diffDays <= (thresholds.activeDays ?? 45)) return 'active'
  if (diffDays <= (thresholds.dormantDays ?? 150)) return 'steady'
  return 'dormant'
}

export function normalizeTaskDockTask(task, projectFullName, projectName, agentConfig, claimCommand = '/认领') {
  return {
    id: `${projectFullName}#${task.number}`,
    number: Number(task.number),
    repo: task.repo || projectFullName,
    repoShort: task.repoShort || projectFullName.split('/')[1] || projectName,
    projectName,
    source: 'taskdock',
    kind: task.kind === 'bug' ? 'bug' : 'task',
    title: String(task.title || task.rawTitle || `Issue #${task.number}`),
    url: String(task.url || `https://github.com/${projectFullName}/issues/${task.number}`),
    commentUrl: String(task.commentUrl || `${task.url || `https://github.com/${projectFullName}/issues/${task.number}`}#issuecomment-new`),
    state: task.state === 'closed' ? 'closed' : 'open',
    status: ['available', 'claimed', 'blocked', 'done'].includes(task.status) ? task.status : 'available',
    difficulty: ['good-first', 'standard', 'advanced'].includes(task.difficulty) ? task.difficulty : 'standard',
    track: String(task.track || 'general'),
    summary: String(task.summary || task.goal || ''),
    goal: String(task.goal || task.summary || ''),
    entries: Array.isArray(task.entries) ? task.entries.map(String) : [],
    checklist: Array.isArray(task.checklist) ? task.checklist.map(String) : [],
    verifyCmd: String(task.verifyCmd || agentConfig?.defaultVerifyCmd || ''),
    labels: Array.isArray(task.labels) ? task.labels.map(String) : [],
    assignees: Array.isArray(task.assignees)
      ? task.assignees.map((a) => ({
          login: String(a.login || ''),
          avatarUrl: String(a.avatarUrl || `https://github.com/${a.login}.png?size=96`),
          url: String(a.url || `https://github.com/${a.login}`),
        }))
      : [],
    comments: Number(task.comments || 0),
    createdAt: String(task.createdAt || new Date().toISOString()),
    updatedAt: String(task.updatedAt || new Date().toISOString()),
    claimCommand,
    agent: {
      guideFiles: Array.isArray(agentConfig?.guideFiles) ? agentConfig.guideFiles : ['AGENTS.md', 'CONTRIBUTING.md'],
      prTemplate: String(agentConfig?.prTemplate || '.github/pull_request_template.md'),
      defaultVerifyCmd: String(agentConfig?.defaultVerifyCmd || ''),
    },
  }
}

export function normalizeGitHubIssue(issue, projectFullName, projectName, goodFirstLabels = []) {
  const labels = (issue.labels || []).map((lb) => (typeof lb === 'string' ? lb : lb?.name || '')).filter(Boolean)
  const lower = new Set(labels.map((l) => l.toLowerCase()))
  const goodFirstSet = new Set(goodFirstLabels.map((l) => l.toLowerCase()))
  const assignees = (issue.assignees || []).map((a) => ({
    login: a.login,
    avatarUrl: a.avatar_url || `https://github.com/${a.login}.png?size=96`,
    url: a.html_url || `https://github.com/${a.login}`,
  }))

  let difficulty = 'standard'
  if ([...lower].some((l) => goodFirstSet.has(l) || l.includes('good first') || l.includes('新手'))) {
    difficulty = 'good-first'
  } else if ([...lower].some((l) => l.includes('advanced') || l.includes('hard') || l.includes('进阶'))) {
    difficulty = 'advanced'
  }

  let status = 'available'
  if (issue.state === 'closed') status = 'done'
  else if ([...lower].some((l) => l.includes('blocked') || l.includes('阻塞'))) status = 'blocked'
  else if (assignees.length > 0) status = 'claimed'

  const cleanBody = String(issue.body || '').replace(/\r\n/g, '\n').trim()
  const summary = cleanBody.split('\n').find((l) => l.trim() && !l.trim().startsWith('#'))?.slice(0, 160) || ''

  return {
    id: `${projectFullName}#${issue.number}`,
    number: Number(issue.number),
    repo: projectFullName,
    repoShort: projectFullName.split('/')[1] || projectName,
    projectName,
    source: 'github-issue',
    kind: lower.has('bug') ? 'bug' : 'task',
    title: String(issue.title || `Issue #${issue.number}`),
    url: String(issue.html_url),
    commentUrl: `${issue.html_url}#issuecomment-new`,
    state: issue.state === 'closed' ? 'closed' : 'open',
    status,
    difficulty,
    track: 'general',
    summary,
    goal: cleanBody.slice(0, 600),
    entries: [],
    checklist: [],
    verifyCmd: '',
    labels,
    assignees,
    comments: Number(issue.comments || 0),
    createdAt: String(issue.created_at || new Date().toISOString()),
    updatedAt: String(issue.updated_at || new Date().toISOString()),
    claimCommand: '你好，我想认领这个 Issue！',
    agent: {
      guideFiles: ['README.md', 'CONTRIBUTING.md'],
      prTemplate: '.github/pull_request_template.md',
      defaultVerifyCmd: '',
    },
  }
}

export function computeAdventurerBadges(adv) {
  const badges = []
  if (adv.mergedPrs >= 1 || adv.commits >= 5) badges.push('first-merge')
  if (adv.projects.length >= 2) badges.push('cross-repo')
  if (adv.maintains.length >= 1) badges.push('quest-mentor')
  if (adv.commits >= 40 || adv.mergedPrs >= 10) badges.push('core-builder')
  return badges
}

const GENERIC_HEADING_RE = /^(?:安装|快速开始|参与建设|依赖|目录|许可|协议|致谢|install|installation|usage|getting started|contributing|license|gallery|table of contents|dependencies|naming convention)\b/i

export function extractReadmeSummary(markdown) {
  if (!markdown) return ''
  const lines = String(markdown).replace(/\r\n/g, '\n').split('\n')
  let inCodeFence = false
  let seenH1 = false

  for (const raw of lines) {
    const line = raw.trim()
    if (line.startsWith('```')) {
      inCodeFence = !inCodeFence
      continue
    }
    if (inCodeFence || !line) continue
    if (/^<\/?(?:div|p|img|a|br|center|details|summary|table|tr|td|th|picture|source|h1)\b/i.test(line)) continue
    if (/^<!--/.test(line) || /^[-*_]{3,}$/.test(line)) continue
    if (/^!\[/.test(line) || /^\[!\[/.test(line)) continue
    if (/^\[[^\]]+\]\([^)]+\)(?:\s*[·|•/]\s*\[[^\]]+\]\([^)]+\))+$/i.test(line)) continue
    if (/^\|.*\|$/.test(line) || /^>/.test(line)) continue

    if (/^#\s+/.test(line)) {
      seenH1 = true
      continue
    }

    const subHeading = line.match(/^#{2,3}\s+(.+)$/)
    if (subHeading) {
      const headingText = subHeading[1].trim()
      if (seenH1 && !GENERIC_HEADING_RE.test(headingText) && headingText.length >= 10) {
        return headingText.replace(/`([^`]+)`/g, '$1').slice(0, 160)
      }
      continue
    }

    if (/^[-*+]\s+/.test(line)) continue

    const cleaned = line
      .replace(/!\[[^\]]*\]\([^)]+\)/g, '')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/[*_~]+/g, '')
      .replace(/\s+/g, ' ')
      .trim()

    if (cleaned.length >= 8) {
      return cleaned.slice(0, 160)
    }
  }

  return ''
}

async function fetchText(url, headers = {}) {
  const res = await fetch(url, { headers })
  if (!res.ok) return null
  return res.text()
}

async function tryFetchReadmeSummary(repoFullName, headers) {
  const rawHeaders = { ...headers, Accept: 'application/vnd.github.raw' }
  const candidates = [
    `https://api.github.com/repos/${repoFullName}/contents/README-zh.md`,
    `https://api.github.com/repos/${repoFullName}/contents/README.zh-CN.md`,
    `https://api.github.com/repos/${repoFullName}/readme`,
  ]
  for (const url of candidates) {
    try {
      const md = await fetchText(url, rawHeaders)
      const summary = extractReadmeSummary(md)
      if (summary) return summary
    } catch {
      // ignore missing localized readme
    }
  }
  return ''
}

async function fetchJson(url, headers = {}) {
  const res = await fetch(url, { headers })
  if (!res.ok) {
    const err = new Error(`HTTP ${res.status} for ${url}`)
    err.status = res.status
    throw err
  }
  return res.json()
}

async function tryFetchTaskDockSnapshot(repoFullName, override, probeBranch, hasPages = false) {
  const candidates = []
  if (override?.taskdockUrl) candidates.push(override.taskdockUrl)
  if (probeBranch) {
    candidates.push(`https://raw.githubusercontent.com/${repoFullName}/${probeBranch}/data/community-data.json`)
  }
  if (hasPages && repoFullName.includes('/')) {
    const [owner, repoName] = repoFullName.split('/')
    candidates.push(`https://${owner.toLowerCase()}.github.io/${repoName}/data/community-data.json`)
  }
  for (const url of candidates) {
    try {
      const data = await fetchJson(url, { 'User-Agent': 'osa-guild-board-sync/0.1' })
      if (data && typeof data === 'object' && Array.isArray(data.tasks)) {
        return { url, data }
      }
    } catch {
      // fallback silently when repo does not use TaskDock
    }
  }
  return null
}

async function syncFromGitHub(cfg) {
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || ''
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'osa-guild-board-sync/0.1',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }

  const org = cfg.guild?.org
  if (!org) throw new Error('projects.yml missing guild.org')

  const discovery = cfg.discovery || {}
  const excludeSet = new Set((discovery.excludeRepos || []).map((r) => String(r).toLowerCase()))
  const overrides = Array.isArray(cfg.overrides) ? cfg.overrides : []
  const overrideMap = new Map()
  for (const ov of overrides) {
    if (ov?.repo) overrideMap.set(String(ov.repo).toLowerCase(), ov)
  }

  let rawRepos = []
  if (discovery.autoDiscover !== false) {
    try {
      rawRepos = await fetchJson(`https://api.github.com/orgs/${org}/repos?type=public&sort=pushed&per_page=100`, headers)
    } catch (err) {
      if (err.status === 404) {
        rawRepos = await fetchJson(`https://api.github.com/users/${org}/repos?type=public&sort=pushed&per_page=100`, headers)
      } else {
        throw err
      }
    }
  }

  const repoByFull = new Map()
  for (const r of rawRepos) {
    const shortLower = String(r.name || '').toLowerCase()
    const fullLower = String(r.full_name || '').toLowerCase()
    if (excludeSet.has(shortLower) || excludeSet.has(fullLower)) continue
    if (!discovery.includeForks && r.fork) continue
    if (!discovery.includeArchived && r.archived) continue
    repoByFull.set(fullLower, r)
  }

  // Also fetch any explicitly overridden external repos (e.g. kajimi16/taskdock)
  for (const [fullLower, ov] of overrideMap.entries()) {
    if (ov.hidden) {
      repoByFull.delete(fullLower)
      continue
    }
    if (!repoByFull.has(fullLower)) {
      try {
        const fetched = await fetchJson(`https://api.github.com/repos/${ov.repo}`, headers)
        repoByFull.set(fullLower, fetched)
      } catch (err) {
        console.warn(`[sync-org] skipping override repo ${ov.repo}: ${err.message}`)
      }
    }
  }

  const projects = []
  const allQuests = []
  const adventurerMap = new Map()
  const chronicle = []
  const thresholds = cfg.guild?.thresholds || { activeDays: 45, dormantDays: 150 }

  for (const [fullLower, repo] of repoByFull.entries()) {
    const ov = overrideMap.get(fullLower) || {}
    if (ov.hidden) continue

    const fullName = repo.full_name
    const displayName = ov.displayName || repo.name
    const activityStatus = classifyActivity(repo.pushed_at, repo.archived, thresholds)

    const [tdResult, contributorsRaw, pullsRaw, releasesRaw, readmeSummary] = await Promise.all([
      tryFetchTaskDockSnapshot(fullName, ov, discovery.autoProbeTaskDockBranch || 'taskdock-data', Boolean(repo.has_pages)),
      fetchJson(`https://api.github.com/repos/${fullName}/contributors?per_page=8`, headers).catch(() => []),
      fetchJson(`https://api.github.com/repos/${fullName}/pulls?state=closed&sort=updated&direction=desc&per_page=5`, headers).catch(() => []),
      fetchJson(`https://api.github.com/repos/${fullName}/releases?per_page=2`, headers).catch(() => []),
      !ov.tagline && !repo.description ? tryFetchReadmeSummary(fullName, headers) : Promise.resolve(''),
    ])

    let repoQuests = []
    let taskdockEnabled = false
    let taskdockUrl = null

    if (tdResult) {
      taskdockEnabled = true
      taskdockUrl = tdResult.url
      const td = tdResult.data
      const claimCmd = td.governance?.claimCommands?.[0] || '/认领'
      repoQuests = (td.tasks || []).map((t) => normalizeTaskDockTask(t, fullName, displayName, td.agent, claimCmd))
      // Enrich closed tasks missing assignees with GitHub issue closed_by so completed seals show who finished them
      const closedWithoutAssignee = repoQuests.filter((q) => q.state === 'closed' && q.assignees.length === 0).slice(0, 12)
      if (closedWithoutAssignee.length > 0) {
        await Promise.all(
          closedWithoutAssignee.map(async (q) => {
            try {
              const detail = await fetchJson(`https://api.github.com/repos/${fullName}/issues/${q.number}`, headers)
              if (detail?.closed_by?.login) {
                q.completedBy = {
                  login: detail.closed_by.login,
                  avatarUrl: detail.closed_by.avatar_url || `https://github.com/${detail.closed_by.login}.png?size=96`,
                  url: detail.closed_by.html_url || `https://github.com/${detail.closed_by.login}`,
                }
              }
            } catch {
              // ignore individual lookup errors
            }
          }),
        )
      }
    } else {
      const issuesRaw = await fetchJson(`https://api.github.com/repos/${fullName}/issues?state=open&per_page=15`, headers).catch(() => [])
      repoQuests = issuesRaw
        .filter((it) => !it.pull_request)
        .map((it) => normalizeGitHubIssue(it, fullName, displayName, discovery.goodFirstLabels || []))
    }

    const openQuests = repoQuests.filter((q) => q.state === 'open')
    const availableQuests = openQuests.filter((q) => q.status === 'available')
    const claimedQuests = openQuests.filter((q) => q.status === 'claimed')

    const contributors = (Array.isArray(contributorsRaw) ? contributorsRaw : [])
      .filter((c) => c.login && !String(c.login).endsWith('[bot]'))
      .slice(0, 6)
      .map((c) => ({
        login: c.login,
        avatarUrl: c.avatar_url,
        url: c.html_url,
        contributions: Number(c.contributions || 0),
      }))

    const maintainers = Array.isArray(ov.maintainers) && ov.maintainers.length > 0
      ? ov.maintainers.map((login) => ({
          login,
          avatarUrl: `https://github.com/${login}.png?size=96`,
          url: `https://github.com/${login}`,
        }))
      : contributors.slice(0, 2).map((c) => ({ login: c.login, avatarUrl: c.avatarUrl, url: c.url }))

    for (const c of contributors) {
      const key = c.login.toLowerCase()
      const prev = adventurerMap.get(key) || {
        login: c.login,
        avatarUrl: c.avatarUrl,
        url: c.url,
        commits: 0,
        mergedPrs: 0,
        projects: [],
        maintains: [],
        badges: [],
      }
      prev.commits += c.contributions
      if (!prev.projects.includes(displayName)) prev.projects.push(displayName)
      adventurerMap.set(key, prev)
    }

    for (const m of maintainers) {
      const key = m.login.toLowerCase()
      const prev = adventurerMap.get(key) || {
        login: m.login,
        avatarUrl: m.avatarUrl,
        url: m.url,
        commits: 0,
        mergedPrs: 0,
        projects: [displayName],
        maintains: [],
        badges: [],
      }
      if (!prev.maintains.includes(displayName)) prev.maintains.push(displayName)
      adventurerMap.set(key, prev)
    }

    for (const pr of Array.isArray(pullsRaw) ? pullsRaw : []) {
      if (!pr.merged_at) continue
      const login = pr.user?.login || 'adventurer'
      if (!login.endsWith('[bot]')) {
        const key = login.toLowerCase()
        if (adventurerMap.has(key)) {
          adventurerMap.get(key).mergedPrs += 1
        }
      }
      chronicle.push({
        id: `pr-${fullName}#${pr.number}`,
        type: 'pr-merged',
        repo: fullName,
        projectName: displayName,
        title: pr.title,
        url: pr.html_url,
        actor: {
          login,
          avatarUrl: pr.user?.avatar_url || `https://github.com/${login}.png?size=96`,
          url: pr.user?.html_url || `https://github.com/${login}`,
        },
        timestamp: pr.merged_at,
      })
    }

    for (const rel of Array.isArray(releasesRaw) ? releasesRaw : []) {
      chronicle.push({
        id: `rel-${fullName}@${rel.tag_name}`,
        type: 'release',
        repo: fullName,
        projectName: displayName,
        title: rel.name || rel.tag_name,
        tag: rel.tag_name,
        url: rel.html_url,
        actor: {
          login: rel.author?.login || org,
          avatarUrl: rel.author?.avatar_url || `https://github.com/${org}.png?size=96`,
          url: rel.author?.html_url || `https://github.com/${org}`,
        },
        timestamp: rel.published_at || rel.created_at,
      })
    }

    const techStack = Array.from(
      new Set([
        ...(repo.language ? [repo.language] : []),
        ...(Array.isArray(repo.topics) ? repo.topics.slice(0, 4) : []),
      ]),
    )

    projects.push({
      id: fullName,
      name: repo.name,
      displayName,
      fullName,
      description: ov.tagline || repo.description || readmeSummary || '开源技术协会项目，欢迎查看仓库 README 了解详情。',
      url: repo.html_url,
      homepageUrl: ov.quickstartUrl || repo.homepage || repo.html_url,
      category: ov.category || '开源项目',
      techStack,
      stars: Number(repo.stargazers_count || 0),
      forks: Number(repo.forks_count || 0),
      openIssues: Number(repo.open_issues_count || 0),
      lastPushedAt: repo.pushed_at,
      activityStatus,
      pinned: Boolean(ov.pinned),
      recruiting: ov.recruiting !== undefined ? Boolean(ov.recruiting) : activityStatus === 'active',
      difficulty: ov.difficulty || (availableQuests.some((q) => q.difficulty === 'good-first') ? 'good-first' : 'standard'),
      seekingRoles: Array.isArray(ov.seekingRoles) ? ov.seekingRoles : [],
      joinChannel: ov.joinChannel || null,
      maintainers,
      taskdock: {
        enabled: taskdockEnabled,
        snapshotUrl: taskdockUrl,
      },
      questStats: {
        total: repoQuests.length,
        available: availableQuests.length,
        claimed: claimedQuests.length,
        goodFirst: availableQuests.filter((q) => q.difficulty === 'good-first').length,
      },
    })

    allQuests.push(...repoQuests)
  }

  const statusOrder = { available: 0, claimed: 1, blocked: 2, done: 3 }
  projects.sort((a, b) => Number(b.pinned) - Number(a.pinned) || Date.parse(b.lastPushedAt || 0) - Date.parse(a.lastPushedAt || 0))
  allQuests.sort(
    (a, b) =>
      (statusOrder[a.status] ?? 9) - (statusOrder[b.status] ?? 9) ||
      Date.parse(b.updatedAt || 0) - Date.parse(a.updatedAt || 0),
  )
  chronicle.sort((a, b) => Date.parse(b.timestamp || 0) - Date.parse(a.timestamp || 0))

  const adventurers = Array.from(adventurerMap.values())
    .map((adv) => ({ ...adv, badges: computeAdventurerBadges(adv) }))
    .sort((a, b) => b.mergedPrs * 5 + b.commits - (a.mergedPrs * 5 + a.commits))
    .slice(0, 18)

  return {
    schema: 1,
    mode: 'live',
    generatedAt: new Date().toISOString(),
    guild: cfg.guild,
    discovery: {
      includeForks: Boolean(discovery.includeForks),
      includeArchived: Boolean(discovery.includeArchived),
      excludeRepos: Array.isArray(discovery.excludeRepos) ? discovery.excludeRepos.map(String) : [],
      goodFirstLabels: Array.isArray(discovery.goodFirstLabels) ? discovery.goodFirstLabels.map(String) : [],
    },
    metrics: {
      totalProjects: projects.length,
      activeProjects: projects.filter((p) => p.activityStatus === 'active').length,
      recruitingProjects: projects.filter((p) => p.recruiting).length,
      taskdockProjects: projects.filter((p) => p.taskdock.enabled).length,
      availableQuests: allQuests.filter((q) => q.status === 'available').length,
      goodFirstQuests: allQuests.filter((q) => q.status === 'available' && q.difficulty === 'good-first').length,
      claimedQuests: allQuests.filter((q) => q.status === 'claimed').length,
      adventurers: adventurers.length,
    },
    projects,
    quests: allQuests,
    adventurers,
    chronicle: chronicle.slice(0, 14),
  }
}

export function buildDemoSnapshot(cfg = {}) {
  const now = new Date('2026-12-06T21:15:00+08:00')
  const hoursAgo = (h) => new Date(now.getTime() - h * 3600 * 1000).toISOString()
  const daysAgo = (d) => new Date(now.getTime() - d * 24 * 3600 * 1000).toISOString()

  const avatar = (seed, bg) =>
    `data:image/svg+xml;utf8,${encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" rx="40" fill="${bg}"/><circle cx="40" cy="31" r="14" fill="#FDF6E3" opacity="0.92"/><path d="M18 68c4-15 16-21 22-21s18 6 22 21" fill="#FDF6E3" opacity="0.92"/><text x="40" y="36" text-anchor="middle" font-family="sans-serif" font-size="13" font-weight="700" fill="${bg}">${seed}</text></svg>`,
    )}`

  const people = {
    kajimi16: { login: 'kajimi16', avatarUrl: avatar('卡', '#8B2635'), url: 'https://github.com/kajimi16' },
    EDGW: { login: 'EDGW_', avatarUrl: avatar('ED', '#2E5E4E'), url: 'https://github.com/github' },
    ForQ: { login: 'ForQ', avatarUrl: avatar('FQ', '#4B3B6B'), url: 'https://github.com/github' },
    LinYue: { login: 'LinYue-dev', avatarUrl: avatar('林', '#B06D22'), url: 'https://github.com/github' },
    Mochi: { login: 'mochi-ui', avatarUrl: avatar('糯', '#9E3A4A'), url: 'https://github.com/github' },
    Sora: { login: 'sora-rs', avatarUrl: avatar('空', '#2D4F6C'), url: 'https://github.com/github' },
    XiaoDeng: { login: 'xiaodeng-01', avatarUrl: avatar('灯', '#5B6B2E'), url: 'https://github.com/github' },
    Kuro: { login: 'kuro-ops', avatarUrl: avatar('黑', '#4B443D'), url: 'https://github.com/github' },
  }

  const projects = [
    {
      id: 'kajimi16/taskdock',
      name: 'taskdock',
      displayName: 'TaskDock 协作引擎',
      fullName: 'kajimi16/taskdock',
      description: 'AI 时代零服务器开源协作工作台：单文件 taskdock.yml 驱动双语认领、Anti-Slop PR 守卫、Headless 快照与嵌入式看板。',
      url: 'https://github.com/kajimi16/taskdock',
      homepageUrl: 'https://kajimi16.github.io/taskdock/',
      category: '开发者工具',
      techStack: ['Python', 'TypeScript', 'React', 'GitHub Actions'],
      stars: 128,
      forks: 19,
      openIssues: 7,
      lastPushedAt: hoursAgo(3),
      activityStatus: 'active',
      pinned: true,
      recruiting: true,
      difficulty: 'good-first',
      seekingRoles: ['TypeScript 组件', 'Python 引擎', '文档与示例'],
      joinChannel: {
        label: '引擎工坊交流群',
        value: 'QQ 群 8848-1024（备注 GitHub ID）',
        url: 'https://github.com/kajimi16/taskdock/discussions',
      },
      maintainers: [people.kajimi16, people.LinYue],
      taskdock: { enabled: true, snapshotUrl: 'https://kajimi16.github.io/taskdock/data/community-data.json' },
      questStats: { total: 4, available: 2, claimed: 1, goodFirst: 1 },
    },
    {
      id: 'osa-guild/mcpm',
      name: 'mcpm',
      displayName: 'MCPM · MCP 包管理器',
      fullName: 'osa-guild/mcpm',
      description: '一键发现、安装、沙箱校验并切换多客户端 MCP Server 的跨平台命令行工具，统一管理你的 AI 工具链配置。',
      url: 'https://github.com/osa-guild/mcpm',
      homepageUrl: 'https://github.com/osa-guild/mcpm#readme',
      category: 'AI 与基础设施',
      techStack: ['Rust', 'TypeScript', 'MCP', 'CLI'],
      stars: 94,
      forks: 12,
      openIssues: 9,
      lastPushedAt: hoursAgo(1),
      activityStatus: 'active',
      pinned: true,
      recruiting: true,
      difficulty: 'standard',
      seekingRoles: ['Rust CLI', '配置同步适配器', '单元测试'],
      joinChannel: {
        label: 'MCPM 研发营地',
        value: '协会主群内 @EDGW_ 或提 Discussion',
        url: 'https://github.com/osa-guild/mcpm/issues',
      },
      maintainers: [people.EDGW, people.Sora],
      taskdock: { enabled: true, snapshotUrl: 'https://raw.githubusercontent.com/osa-guild/mcpm/taskdock-data/data/community-data.json' },
      questStats: { total: 3, available: 2, claimed: 1, goodFirst: 1 },
    },
    {
      id: 'osa-guild/oh-my-hita',
      name: 'oh-my-hita',
      displayName: 'OH-MY-HITA 校园助手',
      fullName: 'osa-guild/oh-my-hita',
      description: '面向校园日常的一站式课表、空教室、成绩与校车查询应用；已在 TaskDock 验证上线当晚合入 6 个跨端 PR。',
      url: 'https://github.com/kajimi16/OH-MY-HITA',
      homepageUrl: 'https://kajimi16.github.io/OH-MY-HITA/',
      category: '校园效率应用',
      techStack: ['Flutter', 'Dart', 'TypeScript', 'PWA'],
      stars: 215,
      forks: 34,
      openIssues: 11,
      lastPushedAt: hoursAgo(14),
      activityStatus: 'active',
      pinned: true,
      recruiting: true,
      difficulty: 'good-first',
      seekingRoles: ['Flutter UI', '深色主题适配', '小组件开发'],
      joinChannel: {
        label: '校园产品酒馆',
        value: 'QQ 群 6620-4096（欢迎大一萌新）',
        url: 'https://kajimi16.github.io/OH-MY-HITA/',
      },
      maintainers: [people.kajimi16, people.Mochi],
      taskdock: { enabled: true, snapshotUrl: 'https://kajimi16.github.io/OH-MY-HITA/data/community-data.json' },
      questStats: { total: 3, available: 2, claimed: 1, goodFirst: 2 },
    },
    {
      id: 'osa-guild/osa-unified-frontend',
      name: 'osa-unified-frontend',
      displayName: '统一前端架构',
      fullName: 'osa-guild/osa-unified-frontend',
      description: '沉淀协会官网、活动报名页与内部工具共用的 React + Tailwind 设计规范、基础组件与 CI 模板。',
      url: 'https://github.com/osa-guild/osa-unified-frontend',
      homepageUrl: 'https://github.com/osa-guild/osa-unified-frontend#readme',
      category: '前端与设计系统',
      techStack: ['React', 'Tailwind CSS', 'Vite', 'Storybook'],
      stars: 46,
      forks: 9,
      openIssues: 5,
      lastPushedAt: daysAgo(12),
      activityStatus: 'active',
      pinned: false,
      recruiting: true,
      difficulty: 'good-first',
      seekingRoles: ['前端新人', '交互动效', '组件文档'],
      joinChannel: {
        label: '前端公会频道',
        value: '协会大群内 @Mochi 或直接领 Good First Issue',
        url: 'https://github.com/osa-guild/osa-unified-frontend/issues',
      },
      maintainers: [people.Mochi, people.ForQ],
      taskdock: { enabled: false, snapshotUrl: null },
      questStats: { total: 2, available: 1, claimed: 1, goodFirst: 1 },
    },
    {
      id: 'osa-guild/mirror-status',
      name: 'mirror-status',
      displayName: '校园开源镜像站状态面板',
      fullName: 'osa-guild/mirror-status',
      description: '实时监控校内 Linux / PyPI / npm 镜像同步健康度与带宽走势，并提供一键换源配置生成器。',
      url: 'https://github.com/osa-guild/mirror-status',
      homepageUrl: 'https://github.com/osa-guild/mirror-status#readme',
      category: '运维与基础设施',
      techStack: ['Go', 'Nginx', 'Prometheus', 'Vue'],
      stars: 73,
      forks: 15,
      openIssues: 4,
      lastPushedAt: daysAgo(29),
      activityStatus: 'active',
      pinned: false,
      recruiting: true,
      difficulty: 'standard',
      seekingRoles: ['Linux 运维', 'Go 后端', '换源文档'],
      joinChannel: {
        label: '运维守望塔',
        value: 'QQ 群 9012-7788（镜像站值守组）',
        url: 'https://github.com/osa-guild/mirror-status/issues',
      },
      maintainers: [people.Kuro, people.ForQ],
      taskdock: { enabled: false, snapshotUrl: null },
      questStats: { total: 1, available: 1, claimed: 0, goodFirst: 1 },
    },
    {
      id: 'osa-guild/osa-survival-guide',
      name: 'osa-survival-guide',
      displayName: '新生开源生存指南',
      fullName: 'osa-guild/osa-survival-guide',
      description: '从配置 Git SSH、提交人生第一个 Pull Request 到使用 Linux 终端的图文互动手册，常年欢迎学弟学妹勘误补充。',
      url: 'https://github.com/osa-guild/osa-survival-guide',
      homepageUrl: 'https://github.com/osa-guild/osa-survival-guide',
      category: '文档与科普',
      techStack: ['Markdown', 'VitePress', 'Git'],
      stars: 162,
      forks: 58,
      openIssues: 3,
      lastPushedAt: daysAgo(62),
      activityStatus: 'steady',
      pinned: false,
      recruiting: false,
      difficulty: 'good-first',
      seekingRoles: ['图文编辑', '新生视角的坑点反馈'],
      joinChannel: {
        label: '书馆编辑部',
        value: '直接提 PR 即可获得贡献者徽章',
        url: 'https://github.com/osa-guild/osa-survival-guide/issues',
      },
      maintainers: [people.ForQ],
      taskdock: { enabled: false, snapshotUrl: null },
      questStats: { total: 1, available: 1, claimed: 0, goodFirst: 1 },
    },
  ]

  const quests = [
    {
      id: 'kajimi16/taskdock#42',
      number: 42,
      repo: 'kajimi16/taskdock',
      repoShort: 'taskdock',
      projectName: 'TaskDock 协作引擎',
      source: 'taskdock',
      kind: 'task',
      title: '为 <taskdock-board> 增加紧凑卡片密度与键盘快捷键支持',
      url: 'https://github.com/kajimi16/taskdock/issues/42',
      commentUrl: 'https://github.com/kajimi16/taskdock/issues/42#issuecomment-new',
      state: 'open',
      status: 'available',
      difficulty: 'good-first',
      track: 'portal',
      summary: '让嵌入式看板在文档侧边栏里支持 compact 密度属性，并支持 / 键快速聚焦搜索框。',
      goal: '许多社团官网将 <taskdock-board> 嵌入到窄容器或文档侧栏中。需要新增 density="compact" 属性，并为列表补充 / 聚焦与 Esc 清空搜索的键盘快捷键，同时保持 gzip 体积 <= 12 KB。',
      entries: ['board/src/taskdock-board.js', 'board/tests/board.test.mjs', 'docs/embed-board.md'],
      checklist: [
        '支持 density="comfortable" | "compact" 属性且默认保持向后兼容',
        '按下 / 键自动聚焦搜索框，按下 Esc 清空筛选词',
        '构建后检查 gzip 体积不超过 12 KB，并补齐单元测试',
      ],
      verifyCmd: 'node board/build.mjs && node --test board/tests/board.test.mjs',
      labels: ['good first issue', 'status: available', 'track: portal'],
      assignees: [],
      comments: 3,
      createdAt: daysAgo(3),
      updatedAt: hoursAgo(5),
      claimCommand: '/认领',
      agent: {
        guideFiles: ['AGENTS.md', 'CONTRIBUTING.md'],
        prTemplate: '.github/pull_request_template.md',
        defaultVerifyCmd: 'node board/build.mjs && node --test board/tests/board.test.mjs',
      },
    },
    {
      id: 'kajimi16/taskdock#45',
      number: 45,
      repo: 'kajimi16/taskdock',
      repoShort: 'taskdock',
      projectName: 'TaskDock 协作引擎',
      source: 'taskdock',
      kind: 'task',
      title: '支持在 taskdock.yml 中配置 Org 级多仓库自动发现过滤规则',
      url: 'https://github.com/kajimi16/taskdock/issues/45',
      commentUrl: 'https://github.com/kajimi16/taskdock/issues/45#issuecomment-new',
      state: 'open',
      status: 'claimed',
      difficulty: 'advanced',
      track: 'engine',
      summary: '允许在配置中声明 org + topic 白名单，自动聚合组织下所有活跃项目的任务快照。',
      goal: '当前多仓库聚合需要手工在 project.repos 中逐一列出。新增 project.orgDiscovery 配置块，在保持零第三方依赖的前提下自动发现组织下带指定 Topic 的公开仓库。',
      entries: ['engine/config.py', 'engine/generate.py', 'engine/tests/test_engine.py'],
      checklist: [
        '解析 orgDiscovery.org / includeTopics / excludeRepos 字段并校验',
        '保留对现有 project.repos 的 100% 向后兼容',
        '补充离线 mock 测试覆盖分页与排除逻辑',
      ],
      verifyCmd: 'python3 -B -m unittest discover -s engine/tests -v',
      labels: ['difficulty: advanced', 'status: claimed', 'track: engine'],
      assignees: [people.LinYue],
      comments: 6,
      createdAt: daysAgo(5),
      updatedAt: hoursAgo(2),
      claimCommand: '/认领',
      agent: {
        guideFiles: ['AGENTS.md', 'CONTRIBUTING.md'],
        prTemplate: '.github/pull_request_template.md',
        defaultVerifyCmd: 'python3 -B -m unittest discover -s engine/tests -v',
      },
    },
    {
      id: 'kajimi16/taskdock#47',
      number: 47,
      repo: 'kajimi16/taskdock',
      repoShort: 'taskdock',
      projectName: 'TaskDock 协作引擎',
      source: 'taskdock',
      kind: 'bug',
      title: '修复 Windows 路径分隔符导致 Task Lint 误报入口文件不存在',
      url: 'https://github.com/kajimi16/taskdock/issues/47',
      commentUrl: 'https://github.com/kajimi16/taskdock/issues/47#issuecomment-new',
      state: 'open',
      status: 'available',
      difficulty: 'standard',
      track: 'engine',
      summary: 'Windows 贡献者填写反斜杠路径（如 engine\\config.py）时应先归一化为 POSIX 路径再比对 Git Tree。',
      goal: '在 engine/task_lint.py 中将反斜杠与前导 ./ 统一规范化后再查默认分支 Git Tree，避免误报文件缺失。',
      entries: ['engine/task_lint.py', 'engine/tests/test_task_lint.py'],
      checklist: [
        '将 \\\\ 与前导 ./ 统一归一化为 POSIX 风格路径',
        '保留 (new) 标记检测逻辑不受影响',
        '新增 Windows 风格路径单测用例',
      ],
      verifyCmd: 'python3 -B -m unittest engine/tests/test_task_lint.py -v',
      labels: ['bug', 'status: available', 'track: engine'],
      assignees: [],
      comments: 2,
      createdAt: daysAgo(2),
      updatedAt: hoursAgo(9),
      claimCommand: '/认领',
      agent: {
        guideFiles: ['AGENTS.md', 'CONTRIBUTING.md'],
        prTemplate: '.github/pull_request_template.md',
        defaultVerifyCmd: 'python3 -B -m unittest engine/tests/test_task_lint.py -v',
      },
    },
    {
      id: 'osa-guild/mcpm#18',
      number: 18,
      repo: 'osa-guild/mcpm',
      repoShort: 'mcpm',
      projectName: 'MCPM · MCP 包管理器',
      source: 'taskdock',
      kind: 'task',
      title: '新增 mcpm doctor 子命令：一键检测本机已安装 MCP Server 的连通性',
      url: 'https://github.com/osa-guild/mcpm/issues/18',
      commentUrl: 'https://github.com/osa-guild/mcpm/issues/18#issuecomment-new',
      state: 'open',
      status: 'available',
      difficulty: 'good-first',
      track: 'cli',
      summary: '读取当前配置文件里的所有 MCP Server，并行探测命令是否存在、环境变量是否缺失并输出彩色体检表。',
      goal: '很多同学配完 MCP 后不知道为什么连不上。实现 mcpm doctor，校验本地可执行文件、必填 env 变量以及 JSON 语法合法性，并给出修复提示。',
      entries: ['src/commands/doctor.rs', 'src/cli.rs', 'tests/doctor_test.rs'],
      checklist: [
        '校验每个 Server 的 command 是否在 PATH 中可执行',
        '检测缺失的必填环境变量并以脱敏方式提示名称',
        '支持 --json 输出便于脚本集成',
      ],
      verifyCmd: 'cargo test doctor',
      labels: ['good first issue', 'status: available', 'cli'],
      assignees: [],
      comments: 4,
      createdAt: daysAgo(4),
      updatedAt: hoursAgo(4),
      claimCommand: '/认领',
      agent: {
        guideFiles: ['AGENTS.md', 'README.md'],
        prTemplate: '.github/pull_request_template.md',
        defaultVerifyCmd: 'cargo test',
      },
    },
    {
      id: 'osa-guild/mcpm#21',
      number: 21,
      repo: 'osa-guild/mcpm',
      repoShort: 'mcpm',
      projectName: 'MCPM · MCP 包管理器',
      source: 'taskdock',
      kind: 'task',
      title: '支持导出/同步 Antigravity 与 Claude Desktop 的双端配置 Profile',
      url: 'https://github.com/osa-guild/mcpm/issues/21',
      commentUrl: 'https://github.com/osa-guild/mcpm/issues/21#issuecomment-new',
      state: 'open',
      status: 'claimed',
      difficulty: 'standard',
      track: 'sync',
      summary: '实现安全合并写入策略，切换 Profile 时不覆盖用户手写的自定义字段。',
      goal: '通过 JSON 深度合并和自动备份（.bak），实现 mcpm sync --target antigravity,claude，避免覆盖其他无关配置项。',
      entries: ['src/adapters/mod.rs', 'src/adapters/claude.rs', 'src/adapters/antigravity.rs (new)'],
      checklist: [
        '写入目标配置前自动创建带时间戳的备份文件',
        '支持 --dry-run 打印 Diff 预览而不落盘',
        '补齐双端适配器快照测试',
      ],
      verifyCmd: 'cargo test adapters',
      labels: ['status: claimed', 'enhancement'],
      assignees: [people.Sora],
      comments: 5,
      createdAt: daysAgo(6),
      updatedAt: hoursAgo(1),
      claimCommand: '/认领',
      agent: {
        guideFiles: ['AGENTS.md', 'README.md'],
        prTemplate: '.github/pull_request_template.md',
        defaultVerifyCmd: 'cargo test',
      },
    },
    {
      id: 'osa-guild/mcpm#24',
      number: 24,
      repo: 'osa-guild/mcpm',
      repoShort: 'mcpm',
      projectName: 'MCPM · MCP 包管理器',
      source: 'taskdock',
      kind: 'task',
      title: '为 MCP 注册表索引增加 SHA-256 校验与来源签名验证',
      url: 'https://github.com/osa-guild/mcpm/issues/24',
      commentUrl: 'https://github.com/osa-guild/mcpm/issues/24#issuecomment-new',
      state: 'open',
      status: 'available',
      difficulty: 'advanced',
      track: 'security',
      summary: '防止第三方源被篡改，拉取 registry 索引时校验清单摘要并在不匹配时阻断安装。',
      goal: '在下载远程 registry.json 时同步拉取 checksums.sha256 并严格比对，发现异常时中止安装并输出清晰告警。',
      entries: ['src/registry/fetch.rs', 'src/registry/verify.rs (new)', 'tests/security_test.rs'],
      checklist: [
        '下载索引时自动计算并比对 SHA-256 摘要',
        '摘要不匹配时返回非零退出码且不写入缓存',
        '补充篡改场景单测',
      ],
      verifyCmd: 'cargo test security',
      labels: ['difficulty: advanced', 'security', 'status: available'],
      assignees: [],
      comments: 1,
      createdAt: daysAgo(1),
      updatedAt: hoursAgo(6),
      claimCommand: '/认领',
      agent: {
        guideFiles: ['AGENTS.md', 'README.md'],
        prTemplate: '.github/pull_request_template.md',
        defaultVerifyCmd: 'cargo test',
      },
    },
    {
      id: 'osa-guild/oh-my-hita#88',
      number: 88,
      repo: 'osa-guild/oh-my-hita',
      repoShort: 'oh-my-hita',
      projectName: 'OH-MY-HITA 校园助手',
      source: 'taskdock',
      kind: 'task',
      title: '为“今日课表”卡片增加下一节课倒计时徽章与教室楼层提示',
      url: 'https://github.com/kajimi16/OH-MY-HITA/issues/88',
      commentUrl: 'https://github.com/kajimi16/OH-MY-HITA/issues/88#issuecomment-new',
      state: 'open',
      status: 'available',
      difficulty: 'good-first',
      track: 'ui',
      summary: '距离开课 30 分钟内高亮显示“还有 X 分钟上课”以及对应教学楼简称，极适合大一前端/Flutter 新人首杀！',
      goal: '优化首页课表卡片的临近提醒体验，在距离下一节课 <= 30 分钟时展示柔和脉冲徽章，并解析教室号自动标注楼层。',
      entries: ['lib/widgets/today_schedule_card.dart', 'test/widgets/today_schedule_card_test.dart'],
      checklist: [
        '开课前 30 分钟内显示倒计时胶囊标签',
        '支持亮色与暗色主题高对比度可读',
        '补充 Widget 测试覆盖开课前/上课中/无课三种状态',
      ],
      verifyCmd: 'flutter test test/widgets/today_schedule_card_test.dart',
      labels: ['good first issue', 'status: available', 'ui'],
      assignees: [],
      comments: 4,
      createdAt: daysAgo(2),
      updatedAt: hoursAgo(7),
      claimCommand: '/认领',
      agent: {
        guideFiles: ['AGENTS.md', 'CONTRIBUTING.md'],
        prTemplate: '.github/pull_request_template.md',
        defaultVerifyCmd: 'flutter test',
      },
    },
    {
      id: 'osa-guild/oh-my-hita#91',
      number: 91,
      repo: 'osa-guild/oh-my-hita',
      repoShort: 'oh-my-hita',
      projectName: 'OH-MY-HITA 校园助手',
      source: 'taskdock',
      kind: 'task',
      title: '支持将本学期课表一键导出为标准 .ics 日历文件',
      url: 'https://github.com/kajimi16/OH-MY-HITA/issues/91',
      commentUrl: 'https://github.com/kajimi16/OH-MY-HITA/issues/91#issuecomment-new',
      state: 'open',
      status: 'available',
      difficulty: 'good-first',
      track: 'feature',
      summary: '让同学们把课表直接导入 iOS / Android / Google 日历，含单双周循环规则。',
      goal: '实现 RFC 5545 标准的 .ics 生成器，正确处理单双周与调休日期，并在课表页右上角菜单增加「导出到系统日历」。',
      entries: ['lib/services/ics_exporter.dart (new)', 'lib/pages/timetable_page.dart', 'test/services/ics_exporter_test.dart'],
      checklist: [
        '导出的 .ics 文件可在 Apple Calendar 与 Google Calendar 正常导入',
        '正确标注课程名、地点、周次与提醒时间',
        '补充单双周转换单元测试',
      ],
      verifyCmd: 'flutter test test/services/ics_exporter_test.dart',
      labels: ['good first issue', 'status: available', 'feature'],
      assignees: [],
      comments: 2,
      createdAt: daysAgo(3),
      updatedAt: hoursAgo(11),
      claimCommand: '/认领',
      agent: {
        guideFiles: ['AGENTS.md', 'CONTRIBUTING.md'],
        prTemplate: '.github/pull_request_template.md',
        defaultVerifyCmd: 'flutter test',
      },
    },
    {
      id: 'osa-guild/oh-my-hita#84',
      number: 84,
      repo: 'osa-guild/oh-my-hita',
      repoShort: 'oh-my-hita',
      projectName: 'OH-MY-HITA 校园助手',
      source: 'taskdock',
      kind: 'bug',
      title: '修复空教室查询在节假日切换时偶发缓存未刷新问题',
      url: 'https://github.com/kajimi16/OH-MY-HITA/issues/84',
      commentUrl: 'https://github.com/kajimi16/OH-MY-HITA/issues/84#issuecomment-new',
      state: 'open',
      status: 'claimed',
      difficulty: 'standard',
      track: 'data',
      summary: '将缓存 Key 补充校历周次与日期维度，并支持下拉强制刷新。',
      goal: '定位空教室缓存失效逻辑，按 YYYY-MM-DD + 教学楼作为缓存键，并在下拉刷新时绕过本地缓存。',
      entries: ['lib/services/classroom_cache.dart', 'test/services/classroom_cache_test.dart'],
      checklist: [
        '缓存 Key 包含日期维度，跨天自动失效',
        '下拉刷新强制拉取最新数据',
        '补充跨天失效单测',
      ],
      verifyCmd: 'flutter test test/services/classroom_cache_test.dart',
      labels: ['bug', 'status: claimed'],
      assignees: [people.XiaoDeng],
      comments: 5,
      createdAt: daysAgo(5),
      updatedAt: hoursAgo(8),
      claimCommand: '/认领',
      agent: {
        guideFiles: ['AGENTS.md', 'CONTRIBUTING.md'],
        prTemplate: '.github/pull_request_template.md',
        defaultVerifyCmd: 'flutter test',
      },
    },
    {
      id: 'osa-guild/osa-unified-frontend#12',
      number: 12,
      repo: 'osa-guild/osa-unified-frontend',
      repoShort: 'osa-unified-frontend',
      projectName: '统一前端架构',
      source: 'github-issue',
      kind: 'task',
      title: '补充协会通用 Navbar 组件的移动端抽屉动画与无障碍焦点管理',
      url: 'https://github.com/osa-guild/osa-unified-frontend/issues/12',
      commentUrl: 'https://github.com/osa-guild/osa-unified-frontend/issues/12#issuecomment-new',
      state: 'open',
      status: 'available',
      difficulty: 'good-first',
      track: 'general',
      summary: '非 TaskDock 常规仓库 Issue：按组件规范补齐移动端菜单展开动效与 Esc 关闭，非常适合练手 React + Tailwind。',
      goal: '在通用导航栏组件中为移动端菜单补充平滑过渡、打开时锁定背景滚动，并支持键盘 Esc 关闭和 aria-expanded 属性。',
      entries: [],
      checklist: [],
      verifyCmd: '',
      labels: ['good first issue', 'ui', 'accessibility'],
      assignees: [],
      comments: 2,
      createdAt: daysAgo(7),
      updatedAt: daysAgo(1),
      claimCommand: '你好，我想认领这个 Issue！',
      agent: { guideFiles: ['README.md'], prTemplate: '.github/pull_request_template.md', defaultVerifyCmd: '' },
    },
    {
      id: 'osa-guild/osa-unified-frontend#14',
      number: 14,
      repo: 'osa-guild/osa-unified-frontend',
      repoShort: 'osa-unified-frontend',
      projectName: '统一前端架构',
      source: 'github-issue',
      kind: 'task',
      title: '梳理 Tailwind v4 主题 Token 规范并同步到 Storybook 文档',
      url: 'https://github.com/osa-guild/osa-unified-frontend/issues/14',
      commentUrl: 'https://github.com/osa-guild/osa-unified-frontend/issues/14#issuecomment-new',
      state: 'open',
      status: 'claimed',
      difficulty: 'standard',
      track: 'general',
      summary: '统一协会旗下多个站点的色彩与字号 CSS 变量，减少重复样式代码。',
      goal: '整理一套标准 @theme 变量并在 Storybook 展示亮/暗色对比色卡。',
      entries: [],
      checklist: [],
      verifyCmd: '',
      labels: ['documentation', 'design-system'],
      assignees: [people.Mochi],
      comments: 3,
      createdAt: daysAgo(9),
      updatedAt: daysAgo(2),
      claimCommand: '你好，我想认领这个 Issue！',
      agent: { guideFiles: ['README.md'], prTemplate: '.github/pull_request_template.md', defaultVerifyCmd: '' },
    },
    {
      id: 'osa-guild/mirror-status#9',
      number: 9,
      repo: 'osa-guild/mirror-status',
      repoShort: 'mirror-status',
      projectName: '校园开源镜像站状态面板',
      source: 'github-issue',
      kind: 'task',
      title: '为换源助手增加 uv / pnpm / Cargo 镜像一键复制配置卡片',
      url: 'https://github.com/osa-guild/mirror-status/issues/9',
      commentUrl: 'https://github.com/osa-guild/mirror-status/issues/9#issuecomment-new',
      state: 'open',
      status: 'available',
      difficulty: 'good-first',
      track: 'general',
      summary: '新增现代工具链的校内镜像配置片段，方便新同学配环境不再卡网速。',
      goal: '在镜像使用帮助页补充 uv、pnpm 与 Rust crates.io 的换源命令，并附带一键复制按钮与验证命令。',
      entries: [],
      checklist: [],
      verifyCmd: '',
      labels: ['good first issue', 'help wanted'],
      assignees: [],
      comments: 1,
      createdAt: daysAgo(11),
      updatedAt: daysAgo(3),
      claimCommand: '你好，我想认领这个 Issue！',
      agent: { guideFiles: ['README.md'], prTemplate: '.github/pull_request_template.md', defaultVerifyCmd: '' },
    },
    {
      id: 'osa-guild/osa-survival-guide#31',
      number: 31,
      repo: 'osa-guild/osa-survival-guide',
      repoShort: 'osa-survival-guide',
      projectName: '新生开源生存指南',
      source: 'github-issue',
      kind: 'task',
      title: '补充《如何用 AI Agent 安全且高质量地提交第一个开源 PR》章节',
      url: 'https://github.com/osa-guild/osa-survival-guide/issues/31',
      commentUrl: 'https://github.com/osa-guild/osa-survival-guide/issues/31#issuecomment-new',
      state: 'open',
      status: 'available',
      difficulty: 'good-first',
      track: 'general',
      summary: '纯文档新手任务！结合 TaskDock 规范，写一份避坑指南教新生如何避免提交 AI 垃圾 PR。',
      goal: '撰写一篇面向大一新生的实用指南，包含：先 /认领防撞车、严守修改范围、本地实跑测试并贴输出、礼貌回应 Code Review。',
      entries: [],
      checklist: [],
      verifyCmd: '',
      labels: ['good first issue', 'docs'],
      assignees: [],
      comments: 4,
      createdAt: daysAgo(8),
      updatedAt: daysAgo(2),
      claimCommand: '你好，我想认领这个 Issue！',
      agent: { guideFiles: ['README.md'], prTemplate: '.github/pull_request_template.md', defaultVerifyCmd: '' },
    },
  ]

  const adventurers = [
    { ...people.kajimi16, commits: 148, mergedPrs: 29, projects: ['TaskDock 协作引擎', 'OH-MY-HITA 校园助手'], maintains: ['TaskDock 协作引擎', 'OH-MY-HITA 校园助手'], title: '公会首席铸造师' },
    { ...people.EDGW, commits: 112, mergedPrs: 21, projects: ['MCPM · MCP 包管理器', '统一前端架构'], maintains: ['MCPM · MCP 包管理器'], title: 'AI 工具链执剑人' },
    { ...people.Mochi, commits: 86, mergedPrs: 17, projects: ['统一前端架构', 'OH-MY-HITA 校园助手'], maintains: ['统一前端架构', 'OH-MY-HITA 校园助手'], title: '羊皮纸绘卷师' },
    { ...people.ForQ, commits: 74, mergedPrs: 14, projects: ['新生开源生存指南', '校园开源镜像站状态面板', '统一前端架构'], maintains: ['新生开源生存指南'], title: '组织档案馆长' },
    { ...people.Sora, commits: 63, mergedPrs: 12, projects: ['MCPM · MCP 包管理器'], maintains: ['MCPM · MCP 包管理器'], title: '系统地城游侠' },
    { ...people.LinYue, commits: 51, mergedPrs: 11, projects: ['TaskDock 协作引擎', 'MCPM · MCP 包管理器'], maintains: ['TaskDock 协作引擎'], title: '跨域契约猎人' },
    { ...people.Kuro, commits: 45, mergedPrs: 8, projects: ['校园开源镜像站状态面板'], maintains: ['校园开源镜像站状态面板'], title: '镜像塔守望者' },
    { ...people.XiaoDeng, commits: 9, mergedPrs: 2, projects: ['OH-MY-HITA 校园助手'], maintains: [], title: '新晋见习冒险者' },
  ].map((adv) => ({ ...adv, badges: computeAdventurerBadges(adv) }))

  const chronicle = [
    {
      id: 'rel-taskdock-v0.3.1',
      type: 'release',
      repo: 'kajimi16/taskdock',
      projectName: 'TaskDock 协作引擎',
      title: 'v0.3.1 · 嵌入式 <taskdock-board> 10.4 KB 正式发布',
      tag: 'v0.3.1',
      url: 'https://github.com/kajimi16/taskdock/releases',
      actor: people.kajimi16,
      timestamp: hoursAgo(3),
    },
    {
      id: 'pr-mcpm-17',
      type: 'pr-merged',
      repo: 'osa-guild/mcpm',
      projectName: 'MCPM · MCP 包管理器',
      title: 'feat(cli): 支持 Windows PowerShell 自动补全与彩色表格输出',
      url: 'https://github.com/osa-guild/mcpm',
      actor: people.EDGW,
      timestamp: hoursAgo(6),
    },
    {
      id: 'pr-hita-86',
      type: 'pr-merged',
      repo: 'osa-guild/oh-my-hita',
      projectName: 'OH-MY-HITA 校园助手',
      title: 'feat(ui): 适配教务系统冬季作息时间表与夜间护眼配色',
      url: 'https://github.com/kajimi16/OH-MY-HITA',
      actor: people.XiaoDeng,
      timestamp: hoursAgo(14),
    },
    {
      id: 'pr-taskdock-41',
      type: 'pr-merged',
      repo: 'kajimi16/taskdock',
      projectName: 'TaskDock 协作引擎',
      title: 'fix(reconcile): 合入 PR 遗漏关单时自动补关并清理漂移标签',
      url: 'https://github.com/kajimi16/taskdock',
      actor: people.LinYue,
      timestamp: daysAgo(1),
    },
    {
      id: 'pr-frontend-11',
      type: 'pr-merged',
      repo: 'osa-guild/osa-unified-frontend',
      projectName: '统一前端架构',
      title: 'chore(tokens): 升级 Tailwind CSS v4 并清理旧版 PostCSS 配置',
      url: 'https://github.com/osa-guild/osa-unified-frontend',
      actor: people.Mochi,
      timestamp: daysAgo(2),
    },
    {
      id: 'pr-mirror-8',
      type: 'pr-merged',
      repo: 'osa-guild/mirror-status',
      projectName: '校园开源镜像站状态面板',
      title: 'feat(status): 新增 PyPI / HuggingFace 镜像延迟监控探针',
      url: 'https://github.com/osa-guild/mirror-status',
      actor: people.Kuro,
      timestamp: daysAgo(4),
    },
  ]

  const guild = {
    name: cfg.guild?.name || 'OSA 开源冒险者公会',
    shortName: cfg.guild?.shortName || 'OSA Guild',
    tagline: cfg.guild?.tagline || '挑一张顺眼的委托单，从第一行 PR 开始你的开源冒险',
    org: cfg.guild?.org || 'your-osa-org',
    websiteUrl: cfg.guild?.websiteUrl || 'https://github.com/kajimi16/taskdock',
    githubUrl: cfg.guild?.githubUrl || 'https://github.com/kajimi16/taskdock',
    contact: cfg.guild?.contact || {
      showPublicGroup: true,
      groupName: 'OSA 新人冒险者大厅 QQ 群',
      groupNumber: '1024-8848-00',
      discussionsUrl: 'https://github.com/kajimi16/taskdock/discussions',
    },
  }

  return {
    schema: 1,
    mode: 'demo',
    generatedAt: now.toISOString(),
    guild,
    metrics: {
      totalProjects: projects.length,
      activeProjects: projects.filter((p) => p.activityStatus === 'active').length,
      recruitingProjects: projects.filter((p) => p.recruiting).length,
      taskdockProjects: projects.filter((p) => p.taskdock.enabled).length,
      availableQuests: quests.filter((q) => q.status === 'available').length,
      goodFirstQuests: quests.filter((q) => q.status === 'available' && q.difficulty === 'good-first').length,
      claimedQuests: quests.filter((q) => q.status === 'claimed').length,
      adventurers: adventurers.length,
    },
    projects,
    quests,
    adventurers,
    chronicle,
  }
}

function parseCliArgs(argv) {
  const args = { config: DEFAULT_CONFIG, output: DEFAULT_OUTPUT, demo: false }
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i]
    if (token === '--demo') args.demo = true
    else if (token === '--config' && argv[i + 1]) args.config = argv[++i]
    else if (token === '--output' && argv[i + 1]) args.output = argv[++i]
  }
  return args
}

async function main() {
  const args = parseCliArgs(process.argv.slice(2))
  let cfg = {}
  if (fs.existsSync(args.config)) {
    cfg = parseYaml(fs.readFileSync(args.config, 'utf8'))
  }

  const snapshot = args.demo ? buildDemoSnapshot(cfg) : await syncFromGitHub(cfg)
  fs.mkdirSync(path.dirname(args.output), { recursive: true })
  fs.writeFileSync(args.output, `${JSON.stringify(snapshot, null, 2)}\n`, 'utf8')
  console.log(
    `[sync-org] Wrote ${args.output} (${snapshot.mode}): ${snapshot.metrics.totalProjects} projects, ${snapshot.quests.length} quests, ${snapshot.adventurers.length} adventurers.`,
  )
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))
if (isMain) {
  main().catch((err) => {
    console.error(`[sync-org] Failed: ${err.message}`)
    process.exit(1)
  })
}
