import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import {
  BookOpen,
  Clock,
  Cpu,
  ExternalLink,
  GitFork,
  Loader2,
  MessageCircle,
  ScrollText,
  Star,
  Users,
  X,
} from 'lucide-react'
import type { GuildConfigMeta, GuildProject, GuildQuest, LocalPendingClaim } from '../types/guild'
import { formatRelativeTime } from '../services/agentPrompt'
import { fetchLiveRepoDetails, type LiveRepoDetailsResult } from '../services/githubLiveCheck'
import { CornerOrnament, DifficultyRankPill, WaxSealStamp } from './WaxSealBadge'

interface ProjectDetailModalProps {
  project: GuildProject
  quests: GuildQuest[]
  guild: GuildConfigMeta
  goodFirstLabels: string[]
  pendingClaims: Record<string, LocalPendingClaim>
  onClose: () => void
  onSelectQuest: (quest: GuildQuest) => void
  onRepoDetailsLoaded: (details: LiveRepoDetailsResult) => void
}

export function ProjectDetailModal({
  project,
  quests,
  guild,
  goodFirstLabels,
  pendingClaims,
  onClose,
  onSelectQuest,
  onRepoDetailsLoaded,
}: ProjectDetailModalProps) {
  const [loadingLiveDetails, setLoadingLiveDetails] = useState(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  useEffect(() => {
    const needsLiveFetch = project.liveDiscovered || (project.openIssues > 0 && quests.length === 0)
    if (!needsLiveFetch) return
    const controller = new AbortController()
    let active = true
    setLoadingLiveDetails(true)
    fetchLiveRepoDetails(project, goodFirstLabels, controller.signal)
      .then((details) => {
        if (active && details) onRepoDetailsLoaded(details)
      })
      .finally(() => {
        if (active) setLoadingLiveDetails(false)
      })
    return () => {
      active = false
      controller.abort()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id])

  const showGlobalGroup = Boolean(guild.contact?.showPublicGroup)

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/68 backdrop-blur-[3px] flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={project.displayName}
        layoutId={`project-card-${project.id}`}
        transition={{ type: 'spring', stiffness: 320, damping: 28 }}
        onClick={(e) => e.stopPropagation()}
        className="parchment-sheet rounded-[6px] w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden relative my-auto"
      >
        <CornerOrnament difficulty={project.difficulty} />

        {/* Brass pin at top of zoomed notice */}
        <div className="brass-pin absolute top-2.5 left-1/2 -translate-x-1/2 z-10" aria-hidden="true" />

        {/* Sticky top bar */}
        <div className="px-6 sm:px-8 pt-8 pb-4 border-b border-[#b99968]/50 flex items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span className="text-xs font-bold uppercase tracking-wider text-[#7a542b]">
                {project.category}
              </span>
              {project.recruiting && (
                <span className="px-2 py-0.5 rounded-sm bg-[#9e1b2a] text-[#fff6e5] font-guild-serif text-[11px] font-bold">
                  正在招新
                </span>
              )}
              {project.taskdock.enabled && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-[#1f4f6b]/14 text-[#163f58] border border-[#1f4f6b]/30 text-[11px] font-semibold">
                  <Cpu className="w-3.5 h-3.5" />
                  TaskDock 协作引擎已接入
                </span>
              )}
            </div>
            <h2 className="font-guild-serif text-2xl sm:text-3xl font-bold text-[#24150b]">
              {project.displayName}
            </h2>
            <div className="font-guild-mono text-xs text-[#7c6146] mt-1 flex flex-wrap items-center gap-3">
              <span>{project.fullName}</span>
              <span className="inline-flex items-center gap-1">
                <Star className="w-3.5 h-3.5 text-amber-800" />
                {project.stars}
              </span>
              <span className="inline-flex items-center gap-1">
                <GitFork className="w-3.5 h-3.5" />
                {project.forks}
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                最近提交：{formatRelativeTime(project.lastPushedAt)}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭项目详情"
            className="p-2 rounded-full bg-[#4a2c17]/12 hover:bg-[#4a2c17]/22 text-[#3c2312] transition cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Parchment Body */}
        <div className="px-6 sm:px-8 py-5 overflow-y-auto parchment-scroll space-y-6">
          {/* Overview & Tech */}
          <div>
            <p className="text-[15px] leading-relaxed text-[#382516]">{project.description}</p>
            <div className="flex flex-wrap items-center gap-2 mt-3.5">
              <DifficultyRankPill difficulty={project.difficulty} />
              {project.techStack.map((tech) => (
                <span
                  key={tech}
                  className="font-guild-mono text-xs px-2.5 py-0.5 rounded-sm bg-[#6b4823]/10 text-[#4f341a] border border-[#8c6438]/25"
                >
                  {tech}
                </span>
              ))}
            </div>
          </div>

          {/* Onboarding Dual-Channel Box */}
          <div className="rounded-md bg-[#fff9eb]/80 border border-[#bda070]/65 p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h3 className="font-guild-serif text-base font-bold text-[#24150b] flex items-center gap-2">
                <Users className="w-4 h-4 text-[#9e1b2a]" />
                如何参与该项目
              </h3>
              <div className="flex flex-wrap gap-2">
                <a
                  href={project.homepageUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold bg-[#4c2e19] text-[#fff4d6] hover:bg-[#663e22] transition"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  上手文档 / 官网
                </a>
                <a
                  href={project.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold bg-[#6b4823]/15 text-[#3c2312] hover:bg-[#6b4823]/25 border border-[#8c6438]/35 transition"
                >
                  GitHub 仓库
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>

            {project.seekingRoles.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="font-semibold text-[#7a542b]">当前招募方向：</span>
                {project.seekingRoles.map((role) => (
                  <span
                    key={role}
                    className="px-2 py-0.5 rounded-sm bg-[#b45309]/12 text-[#843805] font-medium"
                  >
                    {role}
                  </span>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              {/* Maintainers */}
              <div className="p-3 rounded bg-[#f5e7c9]/65 border border-[#c8ab7b]/55">
                <div className="text-[11px] font-semibold text-[#7a542b] mb-2">项目维护者</div>
                <div className="flex flex-wrap gap-2">
                  {project.maintainers.map((m) => (
                    <a
                      key={m.login}
                      href={m.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-[#fff9ec] border border-[#c8ab7b]/60 hover:border-[#8f3f06] text-xs font-guild-mono text-[#2b1a0e] transition"
                    >
                      <img
                        src={m.avatarUrl}
                        alt={m.login}
                        className="w-5 h-5 rounded-full object-cover bg-[#5c432e]"
                      />
                      @{m.login}
                    </a>
                  ))}
                </div>
              </div>

              {/* Channel / Group */}
              <div className="p-3 rounded bg-[#f5e7c9]/65 border border-[#c8ab7b]/55">
                <div className="text-[11px] font-semibold text-[#7a542b] mb-1.5 flex items-center gap-1">
                  <MessageCircle className="w-3.5 h-3.5" />
                  {project.joinChannel?.label || (showGlobalGroup ? guild.contact?.groupName : '交流讨论区')}
                </div>
                <div className="text-xs text-[#3b2515] font-medium">
                  {project.joinChannel?.value ||
                    (showGlobalGroup
                      ? `群号：${guild.contact?.groupNumber}`
                      : '欢迎直接前往 GitHub Issues / Discussions 交流')}
                </div>
                {(project.joinChannel?.url || guild.contact?.discussionsUrl) && (
                  <a
                    href={project.joinChannel?.url || guild.contact?.discussionsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#8f3f06] hover:underline mt-1.5"
                  >
                    前往 GitHub 讨论区
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Embedded Sub-Quests of this Project */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="font-guild-serif text-lg font-bold text-[#24150b] flex items-center gap-2">
                <ScrollText className="w-5 h-5 text-[#8f3f06]" />
                本项目开放任务（{quests.length}）
              </h3>
              <span className="text-xs text-[#6d5137]">
                点击任意任务查看详情并认领
              </span>
            </div>

            {loadingLiveDetails ? (
              <div className="p-5 rounded border border-dashed border-[#b69566] text-center text-xs text-[#6d5137] flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                正在从 GitHub 实时读取该仓库的开放任务…
              </div>
            ) : quests.length === 0 ? (
              <div className="p-5 rounded border border-dashed border-[#b69566] text-center text-sm text-[#6d5137]">
                当前仓库暂无开放 Issue，欢迎直接去 GitHub 提交 Issue 讨论想法。
              </div>
            ) : (
              <div className="space-y-2.5">
                {quests.map((q) => {
                  const isDone = q.status === 'done' || q.state === 'closed'
                  const isClaimed = !isDone && q.status === 'claimed'
                  const isPending = !isDone && !isClaimed && Boolean(pendingClaims[q.id])
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => onSelectQuest(q)}
                      className="w-full text-left p-3.5 rounded bg-[#fff9ec]/80 hover:bg-[#fffdf6] border border-[#c3a575]/65 hover:border-[#8f3f06] transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer shadow-sm"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <span className="font-guild-mono text-xs text-[#7c6146]">#{q.number}</span>
                          <DifficultyRankPill difficulty={q.difficulty} />
                          {q.source === 'taskdock' && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#1f4f6b]/12 text-[#163f58]">
                              AI 任务包
                            </span>
                          )}
                        </div>
                        <div className="font-guild-serif text-sm font-bold text-[#24150b]">
                          {q.title}
                        </div>
                        {q.summary && (
                          <div className="text-xs text-[#5d432b] mt-1 line-clamp-1">{q.summary}</div>
                        )}
                      </div>

                      <div className="shrink-0 flex items-center gap-2">
                        {isDone ? (
                          <WaxSealStamp
                            variant="done"
                            assigneeLogin={(q.assignees[0] || q.completedBy)?.login}
                            assigneeAvatar={(q.assignees[0] || q.completedBy)?.avatarUrl}
                            compact
                          />
                        ) : isClaimed ? (
                          <WaxSealStamp
                            variant="claimed"
                            assigneeLogin={q.assignees[0]?.login}
                            assigneeAvatar={q.assignees[0]?.avatarUrl}
                            compact
                          />
                        ) : isPending ? (
                          <WaxSealStamp variant="pending" compact />
                        ) : (
                          <span className="px-2.5 py-1 rounded-sm bg-[#9e1b2a] text-[#fff6e5] font-guild-serif text-xs font-bold">
                            查看并认领 →
                          </span>
                        )}
                      </div>
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}
