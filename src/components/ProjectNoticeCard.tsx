import { motion } from 'motion/react'
import { Clock, Cpu, ScrollText, Star, Users } from 'lucide-react'
import type { GuildProject } from '../types/guild'
import { formatRelativeTime } from '../services/agentPrompt'
import { CornerOrnament, DifficultyRankPill } from './WaxSealBadge'

interface ProjectNoticeCardProps {
  project: GuildProject
  index: number
  onSelect: (project: GuildProject) => void
}

const CARD_TILTS = [-1.3, 1.1, -0.7, 1.25, -1.0, 0.85]

export function ProjectNoticeCard({ project, index, onSelect }: ProjectNoticeCardProps) {
  const tilt = CARD_TILTS[index % CARD_TILTS.length]
  const activityBadge =
    project.activityStatus === 'active'
      ? { label: '活跃中', dot: 'bg-emerald-600', text: 'text-emerald-900' }
      : project.activityStatus === 'steady'
        ? { label: '稳定维护', dot: 'bg-amber-600', text: 'text-amber-900' }
        : { label: '休眠', dot: 'bg-stone-500', text: 'text-stone-700' }

  return (
    <motion.article
      layoutId={`project-card-${project.id}`}
      initial={{ opacity: 0, y: 18, rotate: tilt }}
      animate={{ opacity: 1, y: 0, rotate: tilt }}
      whileHover={{ rotate: 0, y: -6, scale: 1.022, zIndex: 20 }}
      transition={{ type: 'spring', stiffness: 320, damping: 24 }}
      onClick={() => onSelect(project)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onSelect(project)
        }
      }}
      className="parchment-sheet parchment-sheet-hover rounded-[4px] p-5 pt-7 cursor-pointer flex flex-col justify-between min-h-[296px] focus:outline-none focus:ring-2 focus:ring-amber-500"
    >
      <CornerOrnament difficulty={project.difficulty} />

      {/* Top physical fastener: Brass pin for pinned projects, linen tape for others */}
      {project.pinned ? (
        <div
          className="brass-pin absolute -top-2.5 left-1/2 -translate-x-1/2 z-10"
          aria-hidden="true"
        />
      ) : (
        <div
          className="linen-tape absolute -top-2.5 left-1/2 -translate-x-1/2 w-16 h-5 -rotate-1 z-10"
          aria-hidden="true"
        />
      )}

      {/* Recruiting crimson corner ribbon */}
      {project.recruiting && (
        <div className="absolute top-3.5 right-3.5 px-2 py-0.5 rounded-sm bg-[#9e1b2a] text-[#fff6e5] font-guild-serif text-[11px] font-bold tracking-wider shadow-sm rotate-2">
          招募贡献者
        </div>
      )}

      <div>
        {/* Category & Engine badge */}
        <div className="flex flex-wrap items-center gap-1.5 pr-20 mb-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#7a5630]">
            {project.category}
          </span>
          {project.taskdock.enabled && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm bg-[#1f4f6b]/12 text-[#163f58] border border-[#1f4f6b]/30 text-[10px] font-semibold">
              <Cpu className="w-3 h-3" />
              TaskDock
            </span>
          )}
          {project.liveDiscovered && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm bg-emerald-900/12 text-emerald-900 border border-emerald-800/30 text-[10px] font-semibold">
              实时发现
            </span>
          )}
        </div>

        {/* Project Title */}
        <h3 className="font-guild-serif text-lg font-bold text-[#24150b] leading-snug">
          {project.displayName}
        </h3>
        <div className="font-guild-mono text-[11px] text-[#7c6146] mt-0.5">{project.fullName}</div>

        {/* Description */}
        <p className="text-[13px] leading-relaxed text-[#473220] mt-2.5 line-clamp-3">
          {project.description}
        </p>

        {/* Tech stack */}
        <div className="flex flex-wrap gap-1.5 mt-3">
          {project.techStack.slice(0, 4).map((tech) => (
            <span
              key={tech}
              className="font-guild-mono text-[11px] px-2 py-0.5 rounded-sm bg-[#6b4823]/10 text-[#4f341a] border border-[#8c6438]/25"
            >
              {tech}
            </span>
          ))}
        </div>

        {/* Seeking roles */}
        {project.seekingRoles.length > 0 && (
          <div className="mt-3 pt-2.5 border-t border-dashed border-[#b08f60]/45">
            <div className="text-[11px] font-semibold text-[#7a542b] mb-1">招募方向：</div>
            <div className="flex flex-wrap gap-1">
              {project.seekingRoles.slice(0, 3).map((role) => (
                <span
                  key={role}
                  className="text-[11px] px-1.5 py-0.5 rounded-sm bg-[#b45309]/10 text-[#7c3406]"
                >
                  #{role}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Footer ledger */}
      <div className="mt-4 pt-3 border-t border-[#bfa072]/50 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <DifficultyRankPill difficulty={project.difficulty} />
          <div className={`inline-flex items-center gap-1.5 text-[11px] font-medium ${activityBadge.text}`}>
            <span className={`w-2 h-2 rounded-full ${activityBadge.dot}`} />
            <Clock className="w-3 h-3 opacity-75" />
            {formatRelativeTime(project.lastPushedAt)}
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-[#5d432b]">
          {/* Maintainers */}
          <div className="flex items-center gap-1.5">
            <div className="flex -space-x-1.5">
              {project.maintainers.slice(0, 3).map((m) => (
                <img
                  key={m.login}
                  src={m.avatarUrl}
                  alt={m.login}
                  title={`负责人 @${m.login}`}
                  className="w-6 h-6 rounded-full border border-[#f5e7c9] object-cover bg-[#5c432e]"
                />
              ))}
            </div>
            <span className="text-[11px] text-[#6d5137] inline-flex items-center gap-0.5">
              <Users className="w-3 h-3" />
              {project.maintainers[0]?.login || 'OSA'}
            </span>
          </div>

          {/* Quests & Stars */}
          <div className="flex items-center gap-2.5 font-guild-mono text-[11px]">
            <span className="inline-flex items-center gap-1 text-[#7b5222]" title="GitHub Stars">
              <Star className="w-3.5 h-3.5 fill-amber-600/30 text-amber-800" />
              {project.stars}
            </span>
            <span
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm font-semibold ${
                project.questStats.available > 0
                  ? 'bg-emerald-900/12 text-emerald-900'
                  : 'bg-stone-500/10 text-stone-700'
              }`}
            >
              <ScrollText className="w-3 h-3" />
              {project.questStats.available} 可认领
            </span>
          </div>
        </div>
      </div>
    </motion.article>
  )
}
