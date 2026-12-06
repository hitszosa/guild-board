import { motion } from 'motion/react'
import { Bug, Cpu, MessageSquare, Sparkles } from 'lucide-react'
import type { GuildQuest, LocalPendingClaim } from '../types/guild'
import { CornerOrnament, DifficultyRankPill, WaxSealStamp } from './WaxSealBadge'

interface QuestNoticeCardProps {
  quest: GuildQuest
  index: number
  pendingClaim?: LocalPendingClaim
  onSelect: (quest: GuildQuest) => void
}

const QUEST_TILTS = [0.9, -1.25, 1.15, -0.8, 0.75, -1.1]

export function QuestNoticeCard({ quest, index, pendingClaim, onSelect }: QuestNoticeCardProps) {
  const tilt = QUEST_TILTS[index % QUEST_TILTS.length]
  const isDoneOnGitHub = quest.status === 'done' || quest.state === 'closed'
  const isClaimedOnGitHub = !isDoneOnGitHub && quest.status === 'claimed'
  const isPendingLocal = !isDoneOnGitHub && !isClaimedOnGitHub && Boolean(pendingClaim)
  const firstAssignee = quest.assignees[0]
  const completer = firstAssignee || quest.completedBy || undefined

  return (
    <motion.article
      layoutId={`quest-card-${quest.id}`}
      initial={{ opacity: 0, y: 18, rotate: tilt }}
      animate={{ opacity: 1, y: 0, rotate: tilt }}
      whileHover={{ rotate: 0, y: -6, scale: 1.024, zIndex: 20 }}
      transition={{ type: 'spring', stiffness: 330, damping: 24 }}
      onClick={() => onSelect(quest)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onSelect(quest)
        }
      }}
      className="parchment-sheet parchment-sheet-hover rounded-[4px] p-5 pt-7 cursor-pointer flex flex-col justify-between min-h-[264px] focus:outline-none focus:ring-2 focus:ring-amber-500"
    >
      <CornerOrnament difficulty={quest.difficulty} />

      {/* Top fastener */}
      <div
        className="brass-pin absolute -top-2.5 left-1/2 -translate-x-1/2 z-10"
        aria-hidden="true"
      />

      <div>
        {/* Project origin & issue number */}
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="font-guild-mono text-[11px] font-semibold px-2 py-0.5 rounded-sm bg-[#3b2314]/10 text-[#4c2f1a] truncate max-w-[70%]">
            {quest.projectName}
          </span>
          <span className="font-guild-mono text-[11px] text-[#7c6146] shrink-0">
            #{quest.number}
          </span>
        </div>

        {/* Difficulty & TaskDock / Bug badges */}
        <div className="flex flex-wrap items-center gap-1.5 mb-2.5">
          <DifficultyRankPill difficulty={quest.difficulty} />
          {quest.source === 'taskdock' && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm bg-[#1f4f6b]/12 text-[#163f58] border border-[#1f4f6b]/30 text-[10px] font-semibold">
              <Cpu className="w-3 h-3" />
              AI 任务包就绪
            </span>
          )}
          {quest.kind === 'bug' && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm bg-rose-900/12 text-rose-900 border border-rose-900/30 text-[10px] font-semibold">
              <Bug className="w-3 h-3" />
              Bug 修复
            </span>
          )}
        </div>

        {/* Quest Title */}
        <h3 className="font-guild-serif text-[16px] font-bold text-[#24150b] leading-snug">
          {quest.title}
        </h3>

        {/* Summary */}
        <p className="text-[13px] leading-relaxed text-[#4f3825] mt-2 line-clamp-3">
          {quest.summary || quest.goal || '点击查看任务详情、参与指南与验收标准。'}
        </p>
      </div>

      {/* Bottom Stamp / Action Row */}
      <div className="mt-4 pt-3 border-t border-dashed border-[#b08f60]/50 flex items-end justify-between gap-2">
        {isDoneOnGitHub ? (
          <WaxSealStamp
            variant="done"
            assigneeLogin={completer?.login}
            assigneeAvatar={completer?.avatarUrl}
            compact
          />
        ) : isClaimedOnGitHub ? (
          <WaxSealStamp
            variant="claimed"
            assigneeLogin={firstAssignee?.login}
            assigneeAvatar={firstAssignee?.avatarUrl}
            compact
          />
        ) : isPendingLocal ? (
          <WaxSealStamp variant="pending" compact />
        ) : (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-900 bg-emerald-900/10 border border-emerald-800/25 px-2 py-1 rounded-sm">
            <Sparkles className="w-3.5 h-3.5" />
            可认领
          </span>
        )}

        <div className="flex items-center gap-2 text-[11px] text-[#6d5137] shrink-0">
          <span className="inline-flex items-center gap-1 font-guild-mono">
            <MessageSquare className="w-3 h-3" />
            {quest.comments}
          </span>
          <span className="font-semibold text-[#8f3f06]">查看详情 →</span>
        </div>
      </div>
    </motion.article>
  )
}
