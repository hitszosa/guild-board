import type { GuildAdventurer } from '../types/guild'

export interface ContributorTier {
  level: number
  code: string
  name: string
  minXp: number
  nextXp: number | null
  accentBg: string
  accentText: string
  borderColor: string
  ringColor: string
}

export const CONTRIBUTOR_TIERS: ContributorTier[] = [
  {
    level: 1,
    code: 'Lv.1',
    name: 'Lv.1',
    minXp: 0,
    nextXp: 50,
    accentBg: '#18181b',
    accentText: '#fafafa',
    borderColor: '#27272a',
    ringColor: '#52525b',
  },
  {
    level: 2,
    code: 'Lv.2',
    name: 'Lv.2',
    minXp: 50,
    nextXp: 150,
    accentBg: '#b45309',
    accentText: '#fff7ed',
    borderColor: '#c2610c',
    ringColor: '#f59e0b',
  },
  {
    level: 3,
    code: 'Lv.3',
    name: 'Lv.3',
    minXp: 150,
    nextXp: 350,
    accentBg: '#64748b',
    accentText: '#f8fafc',
    borderColor: '#94a3b8',
    ringColor: '#cbd5e1',
  },
  {
    level: 4,
    code: 'Lv.4',
    name: 'Lv.4',
    minXp: 350,
    nextXp: 700,
    accentBg: '#ca8a04',
    accentText: '#fefce8',
    borderColor: '#eab308',
    ringColor: '#fde047',
  },
  {
    level: 5,
    code: 'Lv.5',
    name: 'Lv.5',
    minXp: 700,
    nextXp: 1500,
    accentBg: '#60a5fa',
    accentText: '#eff6ff',
    borderColor: '#7dd3fc',
    ringColor: '#bae6fd',
  },
  {
    level: 6,
    code: 'Lv.6',
    name: 'Lv.6',
    minXp: 1500,
    nextXp: null,
    accentBg: '#4242db',
    accentText: '#eef2ff',
    borderColor: '#4242db',
    ringColor: '#818cf8',
  },
]

export interface ContributorRankBreakdown {
  totalXp: number
  prXp: number
  commitXp: number
  projectXp: number
  maintainerXp: number
  tier: ContributorTier
  nextTier: ContributorTier | null
  progressPct: number
  xpToNext: number
}

/**
 * Deterministic, transparent XP formula computed purely from Org snapshot metrics.
 * Zero backend required.
 */
export function computeContributorRank(adv: GuildAdventurer): ContributorRankBreakdown {
  const prXp = adv.mergedPrs * 30
  const commitXp = adv.commits * 2
  const projectXp = adv.projects.length * 25
  const maintainerXp = adv.maintains.length * 40
  const totalXp = prXp + commitXp + projectXp + maintainerXp

  let tierIndex = 0
  for (let i = CONTRIBUTOR_TIERS.length - 1; i >= 0; i -= 1) {
    if (totalXp >= CONTRIBUTOR_TIERS[i].minXp) {
      tierIndex = i
      break
    }
  }

  const tier = CONTRIBUTOR_TIERS[tierIndex]
  const nextTier = CONTRIBUTOR_TIERS[tierIndex + 1] ?? null

  if (!nextTier) {
    return {
      totalXp,
      prXp,
      commitXp,
      projectXp,
      maintainerXp,
      tier,
      nextTier: null,
      progressPct: 100,
      xpToNext: 0,
    }
  }

  const span = Math.max(1, nextTier.minXp - tier.minXp)
  const gained = Math.max(0, totalXp - tier.minXp)
  const progressPct = Math.min(100, Math.round((gained / span) * 100))

  return {
    totalXp,
    prXp,
    commitXp,
    projectXp,
    maintainerXp,
    tier,
    nextTier,
    progressPct,
    xpToNext: Math.max(0, nextTier.minXp - totalXp),
  }
}
