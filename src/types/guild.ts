export type ActivityStatus = 'active' | 'steady' | 'dormant' | 'archived'
export type QuestStatus = 'available' | 'claimed' | 'blocked' | 'done'
export type DifficultyLevel = 'good-first' | 'standard' | 'advanced'
export type AdventurerBadge = 'first-merge' | 'cross-repo' | 'quest-mentor' | 'core-builder'
export type GuildTab = 'projects' | 'quests' | 'heroes'
export type GuildTheme = 'day' | 'lantern'

export interface GuildPerson {
  login: string
  avatarUrl: string
  url: string
}

export interface JoinChannel {
  label: string
  value: string
  url?: string
}

export interface GuildProject {
  id: string
  name: string
  displayName: string
  fullName: string
  description: string
  url: string
  homepageUrl: string
  category: string
  techStack: string[]
  stars: number
  forks: number
  openIssues: number
  lastPushedAt: string | null
  activityStatus: ActivityStatus
  pinned: boolean
  recruiting: boolean
  difficulty: DifficultyLevel
  seekingRoles: string[]
  joinChannel: JoinChannel | null
  maintainers: GuildPerson[]
  liveDiscovered?: boolean
  taskdock: {
    enabled: boolean
    snapshotUrl: string | null
  }
  questStats: {
    total: number
    available: number
    claimed: number
    goodFirst: number
  }
}

export interface QuestAgentConfig {
  guideFiles: string[]
  prTemplate: string
  defaultVerifyCmd: string
}

export interface GuildQuest {
  id: string
  number: number
  repo: string
  repoShort: string
  projectName: string
  source: 'taskdock' | 'github-issue'
  kind: 'task' | 'bug'
  title: string
  url: string
  commentUrl: string
  state: 'open' | 'closed'
  status: QuestStatus
  difficulty: DifficultyLevel
  track: string
  summary: string
  goal: string
  entries: string[]
  checklist: string[]
  verifyCmd: string
  labels: string[]
  assignees: GuildPerson[]
  completedBy?: GuildPerson | null
  comments: number
  createdAt: string
  updatedAt: string
  claimCommand: string
  agent: QuestAgentConfig
}

export interface GuildAdventurer extends GuildPerson {
  commits: number
  mergedPrs: number
  projects: string[]
  maintains: string[]
  badges: AdventurerBadge[]
  title?: string
}

export interface TavernChronicleItem {
  id: string
  type: 'pr-merged' | 'release'
  repo: string
  projectName: string
  title: string
  tag?: string
  url: string
  actor: GuildPerson
  timestamp: string
}

export interface GuildConfigMeta {
  name: string
  shortName: string
  tagline: string
  org: string
  websiteUrl: string
  githubUrl: string
  contact?: {
    showPublicGroup: boolean
    groupName: string
    groupNumber: string
    discussionsUrl: string
  }
}

export interface GuildDiscoveryMeta {
  includeForks: boolean
  includeArchived: boolean
  excludeRepos: string[]
  goodFirstLabels: string[]
}

export interface OrgSnapshot {
  schema: number
  mode: 'live' | 'demo'
  generatedAt: string
  guild: GuildConfigMeta
  discovery?: GuildDiscoveryMeta
  metrics: {
    totalProjects: number
    activeProjects: number
    recruitingProjects: number
    taskdockProjects: number
    availableQuests: number
    goodFirstQuests: number
    claimedQuests: number
    adventurers: number
  }
  projects: GuildProject[]
  quests: GuildQuest[]
  adventurers: GuildAdventurer[]
  chronicle: TavernChronicleItem[]
}

export interface LocalPendingClaim {
  questId: string
  claimedAt: string
  adventurerAlias: string
}

/**
 * Phase-2 extensibility seam:
 * Phase 1 uses StaticSnapshotProvider reading public/data/org-snapshot.json.
 * Phase 2 can swap in an ApiGuildDataProvider backed by Cloudflare Pages Functions / GitHub OAuth
 * without touching UI components.
 */
export interface GuildDataProvider {
  loadSnapshot(): Promise<OrgSnapshot>
}
