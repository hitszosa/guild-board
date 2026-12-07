import { useCallback, useEffect, useMemo, useState } from 'react'
import { AnimatePresence, MotionConfig } from 'motion/react'
import { Filter, RefreshCw, Search, Sparkles } from 'lucide-react'
import type {
  DifficultyLevel,
  GuildAdventurer,
  GuildProject,
  GuildQuest,
  GuildTab,
  GuildTheme,
  LocalPendingClaim,
  OrgSnapshot,
} from './types/guild'
import { defaultGuildDataProvider } from './services/dataProvider'
import {
  compareQuestsByPriority,
  syncOrgReposLive,
  type LiveQuestPatch,
  type LiveRepoDetailsResult,
} from './services/githubLiveCheck'
import { loadPendingClaims, removePendingClaim, savePendingClaim } from './services/localClaims'
import { playInkCheck, playPaperLift, playStampThud } from './services/soundEffects'
import { GuildHeader } from './components/GuildHeader'
import { SignpostTabs } from './components/SignpostTabs'
import { ProjectNoticeCard } from './components/ProjectNoticeCard'
import { QuestNoticeCard } from './components/QuestNoticeCard'
import { HeroesAndChronicle } from './components/HeroesAndChronicle'
import { ProjectDetailModal } from './components/ProjectDetailModal'
import { QuestDetailModal } from './components/QuestDetailModal'
import { NewcomerScrollModal } from './components/NewcomerScrollModal'
import { ContributorProfileModal } from './components/ContributorProfileModal'

export function App() {
  const [snapshot, setSnapshot] = useState<OrgSnapshot | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [isLiveSyncing, setIsLiveSyncing] = useState(false)
  const [liveSyncedAt, setLiveSyncedAt] = useState<string | null>(null)

  const [theme, setTheme] = useState<GuildTheme>('day')
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [activeTab, setActiveTab] = useState<GuildTab>('projects')

  // Filters
  const [searchQuery, setSearchQuery] = useState('')
  const [onlyRecruiting, setOnlyRecruiting] = useState(false)
  const [onlyTaskDock, setOnlyTaskDock] = useState(false)
  const [questDifficulty, setQuestDifficulty] = useState<'all' | DifficultyLevel>('all')
  const [questStatusFilter, setQuestStatusFilter] = useState<'all' | 'available' | 'claimed'>('all')
  const [questProjectFilter, setQuestProjectFilter] = useState<string>('all')

  // Modals & Local claims
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null)
  const [selectedQuestId, setSelectedQuestId] = useState<string | null>(null)
  const [selectedAdventurer, setSelectedAdventurer] = useState<GuildAdventurer | null>(null)
  const [showGuide, setShowGuide] = useState(false)
  const [pendingClaims, setPendingClaims] = useState<Record<string, LocalPendingClaim>>(() =>
    loadPendingClaims(),
  )

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  const runOrgLiveSync = useCallback(async (baseSnapshot: OrgSnapshot, force = false) => {
    setIsLiveSyncing(true)
    try {
      const result = await syncOrgReposLive(baseSnapshot, { force })
      if (!result) return
      setLiveSyncedAt(result.syncedAt)
      setSnapshot((prev) => {
        if (!prev) return prev
        const nextQuests = result.quests ?? prev.quests
        return {
          ...prev,
          projects: result.projects,
          quests: nextQuests,
          metrics: {
            ...prev.metrics,
            totalProjects: result.projects.length,
            activeProjects: result.projects.filter((p) => p.activityStatus === 'active').length,
            recruitingProjects: result.projects.filter((p) => p.recruiting).length,
            availableQuests: nextQuests.filter((q) => q.state === 'open' && q.status === 'available').length,
            goodFirstQuests: nextQuests.filter(
              (q) => q.state === 'open' && q.status === 'available' && q.difficulty === 'good-first',
            ).length,
            claimedQuests: nextQuests.filter((q) => q.state === 'open' && q.status === 'claimed').length,
          },
        }
      })
    } finally {
      setIsLiveSyncing(false)
    }
  }, [])

  useEffect(() => {
    let alive = true
    setLoading(true)
    defaultGuildDataProvider
      .loadSnapshot()
      .then((data) => {
        if (!alive) return
        setSnapshot(data)
        setError(null)
        void runOrgLiveSync(data, false)
      })
      .catch((err: unknown) => {
        if (!alive) return
        setError(err instanceof Error ? err.message : '加载失败')
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [runOrgLiveSync])

  const filteredProjects = useMemo(() => {
    if (!snapshot) return []
    const q = searchQuery.trim().toLowerCase()
    return snapshot.projects.filter((p) => {
      if (onlyRecruiting && !p.recruiting) return false
      if (onlyTaskDock && !p.taskdock.enabled) return false
      if (!q) return true
      const haystack = [
        p.displayName,
        p.fullName,
        p.description,
        p.category,
        ...p.techStack,
        ...p.seekingRoles,
      ]
        .join(' ')
        .toLowerCase()
      return haystack.includes(q)
    })
  }, [snapshot, searchQuery, onlyRecruiting, onlyTaskDock])

  const filteredQuests = useMemo(() => {
    if (!snapshot) return []
    const q = searchQuery.trim().toLowerCase()
    return snapshot.quests
      .filter((item) => {
        if (questDifficulty !== 'all' && item.difficulty !== questDifficulty) return false
        if (questStatusFilter !== 'all' && item.status !== questStatusFilter) return false
        if (questProjectFilter !== 'all' && item.repo !== questProjectFilter) return false
        if (!q) return true
        const haystack = [item.title, item.summary, item.projectName, item.repo, ...item.labels]
          .join(' ')
          .toLowerCase()
        return haystack.includes(q)
      })
      .sort(compareQuestsByPriority)
  }, [snapshot, searchQuery, questDifficulty, questStatusFilter, questProjectFilter])

  const selectedProject = useMemo(
    () => (snapshot && selectedProjectId ? snapshot.projects.find((p) => p.id === selectedProjectId) ?? null : null),
    [snapshot, selectedProjectId],
  )

  const selectedQuest = useMemo(
    () => (snapshot && selectedQuestId ? snapshot.quests.find((q) => q.id === selectedQuestId) ?? null : null),
    [snapshot, selectedQuestId],
  )

  const projectQuests = useMemo(() => {
    if (!snapshot || !selectedProject) return []
    return snapshot.quests
      .filter((q) => q.repo === selectedProject.fullName)
      .sort(compareQuestsByPriority)
  }, [snapshot, selectedProject])

  function handleSelectProject(project: GuildProject) {
    playPaperLift(soundEnabled)
    setSelectedProjectId(project.id)
  }

  function handleSelectQuest(quest: GuildQuest) {
    playPaperLift(soundEnabled)
    setSelectedProjectId(null)
    setSelectedQuestId(quest.id)
  }

  const handleQuestLiveUpdate = useCallback((questId: string, patch: LiveQuestPatch) => {
    setSnapshot((prev) => {
      if (!prev) return prev
      let changed = false
      const nextQuests = prev.quests.map((q) => {
        if (q.id !== questId) return q
        const same =
          q.state === patch.state &&
          q.status === patch.status &&
          q.comments === patch.comments &&
          q.updatedAt === patch.updatedAt &&
          (q.completedBy?.login || '') === (patch.completedBy?.login || q.completedBy?.login || '') &&
          q.assignees.length === patch.assignees.length &&
          q.assignees.every((a, i) => a.login === patch.assignees[i]?.login) &&
          q.labels.length === patch.labels.length &&
          q.labels.every((lb, i) => lb === patch.labels[i])
        if (same) return q
        changed = true
        return {
          ...q,
          state: patch.state,
          status: patch.status,
          assignees: patch.assignees,
          completedBy: patch.completedBy ?? q.completedBy ?? null,
          labels: patch.labels,
          comments: patch.comments,
          updatedAt: patch.updatedAt,
        }
      })

      if (!changed) return prev

      const nextProjects = prev.projects.map((p) => {
        const repoQuests = nextQuests.filter((q) => q.repo === p.fullName)
        const openQuests = repoQuests.filter((q) => q.state === 'open')
        const available = openQuests.filter((q) => q.status === 'available')
        const claimed = openQuests.filter((q) => q.status === 'claimed')
        return {
          ...p,
          questStats: {
            total: repoQuests.length,
            available: available.length,
            claimed: claimed.length,
            goodFirst: available.filter((q) => q.difficulty === 'good-first').length,
          },
        }
      })

      return {
        ...prev,
        projects: nextProjects,
        quests: nextQuests,
        metrics: {
          ...prev.metrics,
          availableQuests: nextQuests.filter((q) => q.state === 'open' && q.status === 'available').length,
          goodFirstQuests: nextQuests.filter(
            (q) => q.state === 'open' && q.status === 'available' && q.difficulty === 'good-first',
          ).length,
          claimedQuests: nextQuests.filter((q) => q.state === 'open' && q.status === 'claimed').length,
        },
      }
    })

    if (patch.status === 'claimed' || patch.status === 'done') {
      setPendingClaims((prev) => (prev[questId] ? removePendingClaim(questId) : prev))
    }
  }, [])

  const handleRepoDetailsLoaded = useCallback((details: LiveRepoDetailsResult) => {
    setSnapshot((prev) => {
      if (!prev) return prev
      const otherQuests = prev.quests.filter((q) => q.repo !== details.projectId)
      const nextQuests = [...details.quests, ...otherQuests].sort(compareQuestsByPriority)
      const openQuests = details.quests.filter((q) => q.state === 'open')
      const available = openQuests.filter((q) => q.status === 'available')
      const claimed = openQuests.filter((q) => q.status === 'claimed')

      const nextProjects = prev.projects.map((p) => {
        if (p.id !== details.projectId) return p
        return {
          ...p,
          maintainers: details.maintainers.length > 0 ? details.maintainers : p.maintainers,
          questStats: {
            total: details.quests.length,
            available: available.length,
            claimed: claimed.length,
            goodFirst: available.filter((q) => q.difficulty === 'good-first').length,
          },
        }
      })

      return {
        ...prev,
        projects: nextProjects,
        quests: nextQuests,
        metrics: {
          ...prev.metrics,
          availableQuests: nextQuests.filter((q) => q.state === 'open' && q.status === 'available').length,
          goodFirstQuests: nextQuests.filter(
            (q) => q.state === 'open' && q.status === 'available' && q.difficulty === 'good-first',
          ).length,
          claimedQuests: nextQuests.filter((q) => q.state === 'open' && q.status === 'claimed').length,
        },
      }
    })
  }, [])

  function handleClaimLocal(questId: string) {
    playStampThud(soundEnabled)
    window.setTimeout(() => playInkCheck(soundEnabled), 170)
    setPendingClaims(savePendingClaim(questId))
  }

  function handleReleaseLocal(questId: string) {
    setPendingClaims(removePendingClaim(questId))
  }

  function handleJumpToGoodFirst() {
    setActiveTab('quests')
    setQuestDifficulty('good-first')
    setQuestStatusFilter('available')
    setQuestProjectFilter('all')
    setSearchQuery('')
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="guild-wall min-h-screen pb-14 relative">
        {/* Subtle flickering ambient lamp aura in night tavern mode */}
        {theme === 'lantern' && (
          <div
            aria-hidden="true"
            className="lantern-ambient pointer-events-none fixed inset-x-0 top-0 h-[420px] z-0"
            style={{
              background:
                'radial-gradient(ellipse 65% 50% at 50% 0%, rgba(255, 176, 62, 0.22), transparent 72%)',
            }}
          />
        )}

        {loading && (
          <div className="min-h-screen flex flex-col items-center justify-center text-[#f5e3be] gap-3">
            <RefreshCw className="w-7 h-7 animate-spin text-amber-400" />
            <div className="font-guild-serif text-lg">正在加载项目看板数据…</div>
          </div>
        )}

        {!loading && error && (
          <div className="min-h-screen flex items-center justify-center p-6">
            <div className="parchment-sheet rounded-md p-6 max-w-md text-center space-y-3">
              <h2 className="font-guild-serif text-xl font-bold text-[#9e1b2a]">数据加载失败</h2>
              <p className="text-sm text-[#4f3520]">{error}</p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 rounded bg-[#4c2e19] text-[#fff4d6] text-xs font-semibold cursor-pointer"
              >
                重新加载
              </button>
            </div>
          </div>
        )}

        {!loading && snapshot && (
          <>
            <GuildHeader
              snapshot={snapshot}
              theme={theme}
              soundEnabled={soundEnabled}
              pendingCount={Object.keys(pendingClaims).length}
              isLiveSyncing={isLiveSyncing}
              liveSyncedAt={liveSyncedAt}
              onRefreshLive={() => {
                if (snapshot) void runOrgLiveSync(snapshot, true)
              }}
              onToggleTheme={() => setTheme((prev) => (prev === 'day' ? 'lantern' : 'day'))}
              onToggleSound={() => setSoundEnabled((prev) => !prev)}
              onOpenGuide={() => {
                playPaperLift(soundEnabled)
                setShowGuide(true)
              }}
            />

            {/* Main Framed Wooden Noticeboard */}
            <main className="relative z-10 max-w-7xl mx-auto px-3 sm:px-6">
              <div className="guild-board-frame rounded-2xl p-2.5 sm:p-4">
                <div className="guild-board-surface rounded-xl p-4 sm:p-7 min-h-[640px]">
                  {/* Hanging Wooden Signpost Tabs */}
                  <SignpostTabs
                    activeTab={activeTab}
                    projectCount={snapshot.projects.length}
                    availableQuestCount={snapshot.metrics.availableQuests}
                    adventurerCount={snapshot.adventurers.length}
                    onChange={(tab) => {
                      playPaperLift(soundEnabled)
                      setActiveTab(tab)
                    }}
                  />

                  {/* Search & Filter Wooden Tray (for Projects & Quests tabs) */}
                  {(activeTab === 'projects' || activeTab === 'quests') && (
                    <div className="mb-7 p-3.5 rounded-xl bg-[#27150a]/55 border border-[#e6b85c]/22 backdrop-blur-[2px] flex flex-col md:flex-row md:items-center justify-between gap-3">
                      {/* Search parchment box */}
                      <div className="relative flex-1 max-w-md">
                        <Search className="w-4 h-4 text-[#7c5c39] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="search"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder={
                            activeTab === 'projects'
                              ? '搜索项目名称、技术栈（Go / Rust / Typst）或招募方向…'
                              : '搜索任务标题、所属项目或标签…'
                          }
                          className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#fbf2dd] text-[#2b1a0e] placeholder:text-[#8c6e4c] text-sm border border-[#c3a270] focus:outline-none focus:ring-2 focus:ring-amber-400"
                        />
                      </div>

                      {/* Context filters */}
                      {activeTab === 'projects' ? (
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="inline-flex items-center gap-1 text-[#dfc59c] mr-1">
                            <Filter className="w-3.5 h-3.5" />
                            筛选：
                          </span>
                          <button
                            type="button"
                            onClick={() => setOnlyRecruiting((v) => !v)}
                            className={`px-3 py-1.5 rounded-lg border font-medium transition cursor-pointer ${
                              onlyRecruiting
                                ? 'bg-[#9e1b2a] text-[#fff6e5] border-[#f5c08d]/60'
                                : 'bg-[#3c2313]/80 text-[#ebd6b2] border-[#c9922c]/30 hover:border-[#e6b85c]'
                            }`}
                          >
                            仅看招募中
                          </button>
                          <button
                            type="button"
                            onClick={() => setOnlyTaskDock((v) => !v)}
                            className={`px-3 py-1.5 rounded-lg border font-medium transition cursor-pointer ${
                              onlyTaskDock
                                ? 'bg-[#1f4f6b] text-[#eff8ff] border-[#8cc8eb]/60'
                                : 'bg-[#3c2313]/80 text-[#ebd6b2] border-[#c9922c]/30 hover:border-[#e6b85c]'
                            }`}
                          >
                            已接入 TaskDock
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <select
                            aria-label="按项目筛选委托"
                            value={questProjectFilter}
                            onChange={(e) => setQuestProjectFilter(e.target.value)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#3c2313] text-[#f5e3be] border border-[#c9922c]/40 focus:outline-none cursor-pointer"
                          >
                            <option value="all">全部项目</option>
                            {snapshot.projects.map((p) => (
                              <option key={p.id} value={p.fullName}>
                                {p.displayName}
                              </option>
                            ))}
                          </select>

                          <select
                            aria-label="按难度筛选委托"
                            value={questDifficulty}
                            onChange={(e) => setQuestDifficulty(e.target.value as 'all' | DifficultyLevel)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#3c2313] text-[#f5e3be] border border-[#c9922c]/40 focus:outline-none cursor-pointer"
                          >
                            <option value="all">全部难度</option>
                            <option value="good-first">新手友好</option>
                            <option value="standard">常规任务</option>
                            <option value="advanced">进阶挑战</option>
                          </select>

                          <select
                            aria-label="按状态筛选任务"
                            value={questStatusFilter}
                            onChange={(e) => setQuestStatusFilter(e.target.value as 'all' | 'available' | 'claimed')}
                            className="px-2.5 py-1.5 rounded-lg bg-[#3c2313] text-[#f5e3be] border border-[#c9922c]/40 focus:outline-none cursor-pointer"
                          >
                            <option value="all">全部状态</option>
                            <option value="available">可认领</option>
                            <option value="claimed">已认领</option>
                          </select>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Board Content */}
                  {activeTab === 'projects' && (
                    <>
                      {filteredProjects.length === 0 ? (
                        <div className="parchment-sheet rounded-md p-10 text-center max-w-md mx-auto my-12">
                          <p className="font-guild-serif text-lg font-bold text-[#2b1a0e]">
                            未找到匹配的项目
                          </p>
                          <p className="text-xs text-[#694d34] mt-1">
                            试试清空搜索词或取消筛选条件
                          </p>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 sm:gap-7 pt-2">
                          {filteredProjects.map((project, idx) => (
                            <ProjectNoticeCard
                              key={project.id}
                              project={project}
                              index={idx}
                              onSelect={handleSelectProject}
                            />
                          ))}
                        </div>
                      )}
                    </>
                  )}

                  {activeTab === 'quests' && (
                    <>
                      {filteredQuests.length === 0 ? (
                        <div className="parchment-sheet rounded-md p-10 text-center max-w-md mx-auto my-12">
                          <p className="font-guild-serif text-lg font-bold text-[#2b1a0e]">
                            当前筛选条件下暂无任务
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setQuestDifficulty('all')
                              setQuestStatusFilter('all')
                              setQuestProjectFilter('all')
                              setSearchQuery('')
                            }}
                            className="mt-3 px-3.5 py-1.5 rounded bg-[#4c2e19] text-[#fff4d6] text-xs font-semibold cursor-pointer"
                          >
                            重置全部筛选
                          </button>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 sm:gap-7 pt-2">
                          {filteredQuests.map((quest, idx) => (
                            <QuestNoticeCard
                              key={quest.id}
                              quest={quest}
                              index={idx}
                              pendingClaim={pendingClaims[quest.id]}
                              onSelect={handleSelectQuest}
                            />
                          ))}
                        </div>
                      )}
                    </>
                  )}

                  {activeTab === 'heroes' && (
                    <HeroesAndChronicle
                      adventurers={snapshot.adventurers}
                      chronicle={snapshot.chronicle}
                      onSelectAdventurer={(adv) => {
                        playPaperLift(soundEnabled)
                        setSelectedAdventurer(adv)
                      }}
                    />
                  )}
                </div>
              </div>

              {/* Footer */}
              <footer className="mt-6 text-center text-xs text-[#d6ba8d]/80 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5">
                <a
                  href={snapshot.guild.websiteUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-[#fff4d6] transition"
                >
                  <img
                    src={`${import.meta.env.BASE_URL}brand/osa-logo.svg`}
                    alt="HITSZ OSA"
                    className="w-4 h-4 rounded-full bg-white p-[1px]"
                  />
                  <span className="font-medium">HITSZ Open Source Association</span>
                </a>
                <span>·</span>
                <span className="inline-flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  由 GitHub Org + TaskDock 引擎零服务器驱动
                </span>
                <span>·</span>
                <span>仅需维护一份 projects.yml 即可自动同步全协会项目</span>
              </footer>
            </main>

            {/* Modals */}
            <AnimatePresence>
              {selectedProject && (
                <ProjectDetailModal
                  key={selectedProject.id}
                  project={selectedProject}
                  quests={projectQuests}
                  guild={snapshot.guild}
                  goodFirstLabels={snapshot.discovery?.goodFirstLabels || ['good first issue', '难度: 新手友好']}
                  pendingClaims={pendingClaims}
                  onClose={() => setSelectedProjectId(null)}
                  onSelectQuest={handleSelectQuest}
                  onRepoDetailsLoaded={handleRepoDetailsLoaded}
                />
              )}
            </AnimatePresence>

            <AnimatePresence>
              {selectedQuest && (
                <QuestDetailModal
                  key={selectedQuest.id}
                  quest={selectedQuest}
                  pendingClaim={pendingClaims[selectedQuest.id]}
                  onClose={() => setSelectedQuestId(null)}
                  onClaimLocal={handleClaimLocal}
                  onReleaseLocal={handleReleaseLocal}
                  onQuestLiveUpdate={handleQuestLiveUpdate}
                />
              )}
            </AnimatePresence>

            <AnimatePresence>
              {selectedAdventurer && (
                <ContributorProfileModal
                  key={selectedAdventurer.login}
                  adventurer={selectedAdventurer}
                  onClose={() => setSelectedAdventurer(null)}
                />
              )}
            </AnimatePresence>

            <AnimatePresence>
              {showGuide && (
                <NewcomerScrollModal
                  guild={snapshot.guild}
                  onClose={() => setShowGuide(false)}
                  onGoToGoodFirst={handleJumpToGoodFirst}
                />
              )}
            </AnimatePresence>
          </>
        )}
      </div>
    </MotionConfig>
  )
}

export default App
