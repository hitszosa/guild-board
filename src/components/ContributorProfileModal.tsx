import { useEffect } from 'react'
import { motion } from 'motion/react'
import { Award, ExternalLink, GitCommitHorizontal, GitMerge, Sparkles, X } from 'lucide-react'
import type { GuildAdventurer } from '../types/guild'
import { computeContributorRank, CONTRIBUTOR_TIERS } from '../utils/contributorRank'
import { GuildBadgeChip } from './WaxSealBadge'
import { OsaRankCrest } from './OsaRankCrest'

interface ContributorProfileModalProps {
  adventurer: GuildAdventurer
  onClose: () => void
}

export function ContributorProfileModal({ adventurer, onClose }: ContributorProfileModalProps) {
  const rank = computeContributorRank(adventurer)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-[3px] flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={`${adventurer.login} 贡献档案`}
        initial={{ scale: 0.92, opacity: 0, y: 16 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.95, opacity: 0, y: 10 }}
        transition={{ type: 'spring', stiffness: 360, damping: 28 }}
        onClick={(e) => e.stopPropagation()}
        className="parchment-sheet rounded-[6px] w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden relative my-auto"
      >
        <div className="brass-pin absolute top-2.5 left-1/2 -translate-x-1/2 z-10" aria-hidden="true" />

        {/* Header */}
        <div className="relative overflow-hidden px-6 pt-8 pb-4 border-b border-[#b99968]/50 flex items-start justify-between gap-4">
          <OsaRankCrest
            level={rank.tier.level}
            size={128}
            className="pointer-events-none absolute -top-5 right-6 rotate-12 opacity-[0.22] mix-blend-multiply"
          />

          <div className="relative flex items-center gap-4">
            <img
              src={adventurer.avatarUrl}
              alt={adventurer.login}
              className="w-16 h-16 rounded-full border-[3px] object-cover shadow-md bg-[#5c432e]"
              style={{ borderColor: rank.tier.borderColor }}
            />

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-guild-mono text-xl font-bold text-[#24150b]">@{adventurer.login}</h2>
                <span
                  className="inline-flex items-center px-2 py-0.5 rounded-sm font-guild-mono text-xs font-bold border"
                  style={{
                    backgroundColor: `${rank.tier.accentBg}18`,
                    color: rank.tier.accentBg,
                    borderColor: `${rank.tier.accentBg}55`,
                  }}
                >
                  {rank.tier.code}
                </span>
              </div>
              <div className="text-xs text-[#694d34] mt-1 flex flex-wrap items-center gap-3 font-guild-mono">
                <span>总贡献积分：{rank.totalXp} XP</span>
                <span className="inline-flex items-center gap-1">
                  <GitMerge className="w-3.5 h-3.5" />
                  {adventurer.mergedPrs} PR
                </span>
                <span className="inline-flex items-center gap-1">
                  <GitCommitHorizontal className="w-3.5 h-3.5" />
                  {adventurer.commits} Commits
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭贡献档案"
            className="relative p-2 rounded-full bg-[#4a2c17]/12 hover:bg-[#4a2c17]/22 text-[#3c2312] cursor-pointer self-start shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5 overflow-y-auto parchment-scroll space-y-5">
          {/* Progress Bar */}
          <div className="p-4 rounded-md bg-[#fff9ec]/80 border border-[#c3a575]/65 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#3a2414]">当前等级：{rank.tier.code}</span>
              <span className="font-guild-mono text-[#7c5326]">
                {rank.nextTier
                  ? `距 ${rank.nextTier.code} 还差 ${rank.xpToNext} XP`
                  : '已达最高等级'}
              </span>
            </div>
            <div className="w-full h-3 rounded-full bg-[#4a2c17]/15 overflow-hidden border border-[#a98553]/40">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${rank.progressPct}%` }}
                transition={{ duration: 0.65, ease: 'easeOut' }}
                className="h-full rounded-full"
                style={{
                  background: `linear-gradient(90deg, ${rank.tier.accentBg}, ${rank.tier.borderColor})`,
                }}
              />
            </div>

            {/* XP Formula Breakdown */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 text-[11px]">
              <div className="p-2 rounded bg-[#f5e7c9]/70 border border-[#c9ab7a]/45">
                <div className="text-[#7c6146]">PR 合入 (×30)</div>
                <div className="font-guild-mono font-bold text-[#2b1a0e] mt-0.5">+{rank.prXp} XP</div>
              </div>
              <div className="p-2 rounded bg-[#f5e7c9]/70 border border-[#c9ab7a]/45">
                <div className="text-[#7c6146]">代码提交 (×2)</div>
                <div className="font-guild-mono font-bold text-[#2b1a0e] mt-0.5">+{rank.commitXp} XP</div>
              </div>
              <div className="p-2 rounded bg-[#f5e7c9]/70 border border-[#c9ab7a]/45">
                <div className="text-[#7c6146]">参与项目 (×25)</div>
                <div className="font-guild-mono font-bold text-[#2b1a0e] mt-0.5">+{rank.projectXp} XP</div>
              </div>
              <div className="p-2 rounded bg-[#f5e7c9]/70 border border-[#c9ab7a]/45">
                <div className="text-[#7c6146]">维护项目 (×40)</div>
                <div className="font-guild-mono font-bold text-[#2b1a0e] mt-0.5">+{rank.maintainerXp} XP</div>
              </div>
            </div>
          </div>

          {/* Badges & Active Projects */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="p-3.5 rounded bg-[#fff9ec]/75 border border-[#c3a575]/55">
              <div className="text-xs font-bold text-[#4a2e18] mb-2 flex items-center gap-1.5">
                <Award className="w-4 h-4 text-[#9e470c]" />
                已解锁勋章
              </div>
              {adventurer.badges.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {adventurer.badges.map((b) => (
                    <GuildBadgeChip key={b} badge={b} />
                  ))}
                </div>
              ) : (
                <div className="text-xs text-[#7c6146]">完成首个 PR 合入即可解锁「首次合入」勋章</div>
              )}
            </div>

            <div className="p-3.5 rounded bg-[#fff9ec]/75 border border-[#c3a575]/55">
              <div className="text-xs font-bold text-[#4a2e18] mb-2 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#9e470c]" />
                参与的协会项目
              </div>
              <div className="flex flex-wrap gap-1.5">
                {adventurer.projects.map((p) => (
                  <span
                    key={p}
                    className="text-xs px-2 py-0.5 rounded-sm bg-[#5c3c1e]/10 text-[#3f2814] border border-[#8c6438]/25"
                  >
                    {p}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Tier Rules Legend */}
          <div className="p-3.5 rounded bg-[#f5e7c9]/65 border border-dashed border-[#b08f60]/60">
            <div className="text-xs font-bold text-[#5a3b20] mb-2">
              等级制度说明（完全由 GitHub 贡献数据零服务器自动推导）
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {CONTRIBUTOR_TIERS.map((t) => {
                const isCurrent = t.level === rank.tier.level
                return (
                  <div
                    key={t.level}
                    className={`px-2 py-2 rounded text-[11px] flex flex-col items-center gap-1 border ${
                      isCurrent
                        ? 'bg-[#fffdf6] border-[#9e470c] shadow-sm font-bold'
                        : 'bg-[#fff9ec]/60 border-[#c9ab7a]/45 text-[#694d34]'
                    }`}
                  >
                    <OsaRankCrest level={t.level} size={32} className="rotate-12" />
                    <div className="font-guild-mono text-[11px] font-bold">{t.code}</div>
                    <div className="font-guild-mono text-[10px] opacity-75">{t.minXp}+</div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-[#b99968]/50 bg-[#eedcb9]/80 flex items-center justify-between">
          <span className="text-[11px] text-[#6d5137]">等级积分由 GitHub Org 公开贡献数据自动计算</span>
          <a
            href={adventurer.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#4c2e19] text-[#fff4d6] text-xs font-semibold hover:bg-[#663e22] transition"
          >
            访问 GitHub 主页
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </motion.div>
    </motion.div>
  )
}
