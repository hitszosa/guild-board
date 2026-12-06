import { BookOpen, Flame, Github, RefreshCw, Sun, Volume2, VolumeX, Sparkles } from 'lucide-react'
import type { GuildTheme, OrgSnapshot } from '../types/guild'
import { formatRelativeTime } from '../services/agentPrompt'

interface GuildHeaderProps {
  snapshot: OrgSnapshot
  theme: GuildTheme
  soundEnabled: boolean
  pendingCount: number
  isLiveSyncing: boolean
  liveSyncedAt: string | null
  onRefreshLive: () => void
  onToggleTheme: () => void
  onToggleSound: () => void
  onOpenGuide: () => void
}

export function GuildHeader({
  snapshot,
  theme,
  soundEnabled,
  pendingCount,
  isLiveSyncing,
  liveSyncedAt,
  onRefreshLive,
  onToggleTheme,
  onToggleSound,
  onOpenGuide,
}: GuildHeaderProps) {
  const { guild, metrics } = snapshot

  return (
    <header className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-4">
      <div className="wood-plaque rounded-xl px-5 py-4 sm:px-7 sm:py-5 relative overflow-hidden">
        {/* Decorative brass corner rivets */}
        <span className="absolute top-2.5 left-2.5 w-2.5 h-2.5 rounded-full bg-gradient-to-br from-[#ffe8a3] to-[#7c4f13] shadow" />
        <span className="absolute top-2.5 right-2.5 w-2.5 h-2.5 rounded-full bg-gradient-to-br from-[#ffe8a3] to-[#7c4f13] shadow" />
        <span className="absolute bottom-2.5 left-2.5 w-2.5 h-2.5 rounded-full bg-gradient-to-br from-[#ffe8a3] to-[#7c4f13] shadow" />
        <span className="absolute bottom-2.5 right-2.5 w-2.5 h-2.5 rounded-full bg-gradient-to-br from-[#ffe8a3] to-[#7c4f13] shadow" />

        {/* Subtle engraved HITSZ OSA crest watermark on wooden plaque */}
        <img
          src={`${import.meta.env.BASE_URL}brand/osa-logo-mono.svg`}
          alt=""
          aria-hidden="true"
          className="pointer-events-none select-none absolute -right-6 -top-8 w-44 h-44 opacity-[0.07] rotate-12"
        />

        <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          {/* Guild Crest & Identity */}
          <div className="flex items-start sm:items-center gap-4">
            <a
              href={guild.websiteUrl}
              target="_blank"
              rel="noreferrer"
              title={`${guild.name} 官网`}
              className="group relative w-16 h-16 rounded-full bg-gradient-to-br from-[#d99b38] via-[#8f5214] to-[#4e2809] p-1.5 border-2 border-[#f7d894]/80 shadow-[0_6px_18px_rgba(0,0,0,0.45),inset_0_1px_4px_rgba(255,244,214,0.45)] flex items-center justify-center shrink-0 hover:scale-105 transition-transform"
            >
              <img
                src={`${import.meta.env.BASE_URL}brand/osa-logo-mono.svg`}
                alt="HITSZ OSA 徽标"
                className="w-full h-full object-contain drop-shadow-[0_2px_3px_rgba(32,14,4,0.65)]"
              />
            </a>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-guild-serif text-xl sm:text-2xl font-bold tracking-wide text-[#fff4d6]">
                  {guild.name}
                </h1>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#f6d38b]/15 text-[#f7dca1] border border-[#e6b85c]/40">
                  <Sparkles className="w-3 h-3" />
                  {snapshot.mode === 'demo'
                    ? '演示数据预览'
                    : liveSyncedAt
                      ? `已实时同步 · ${formatRelativeTime(liveSyncedAt)}`
                      : `快照同步 · ${formatRelativeTime(snapshot.generatedAt)}`}
                </span>
              </div>
              <p className="text-sm text-[#e8d5b5]/90 mt-1">{guild.tagline}</p>
            </div>
          </div>

          {/* Guild Utility Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onRefreshLive}
              disabled={isLiveSyncing}
              title="向 GitHub 实时拉取组织最新仓库列表"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#2d180b]/80 text-[#f3dfb8] border border-[#c9922c]/35 hover:border-[#e6b85c] disabled:opacity-60 transition cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-emerald-300 ${isLiveSyncing ? 'animate-spin' : ''}`} />
              {isLiveSyncing ? '同步中…' : '同步最新'}
            </button>

            <button
              type="button"
              onClick={onOpenGuide}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#f5e3be] text-[#351f0f] hover:bg-[#fff2d6] transition shadow cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              新人上手指南
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              title={theme === 'day' ? '切换至夜间模式' : '切换至日间模式'}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#2d180b]/80 text-[#f3dfb8] border border-[#c9922c]/35 hover:border-[#e6b85c] transition cursor-pointer"
            >
              {theme === 'day' ? (
                <>
                  <Flame className="w-3.5 h-3.5 text-amber-400" />
                  夜间模式
                </>
              ) : (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-300" />
                  日间模式
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onToggleSound}
              title={soundEnabled ? '静音交互音效' : '开启交互音效'}
              className="inline-flex items-center justify-center p-1.5 rounded-lg bg-[#2d180b]/80 text-[#f3dfb8] border border-[#c9922c]/35 hover:border-[#e6b85c] transition cursor-pointer"
              aria-label={soundEnabled ? '关闭音效' : '开启音效'}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4 text-amber-300" /> : <VolumeX className="w-4 h-4 opacity-60" />}
            </button>

            <a
              href={guild.githubUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#2d180b]/80 text-[#f3dfb8] border border-[#c9922c]/35 hover:border-[#e6b85c] transition"
            >
              <Github className="w-3.5 h-3.5" />
              GitHub Org
            </a>
          </div>
        </div>

        {/* Bottom Guild Status Ledger */}
        <div className="mt-4 pt-3.5 border-t border-[#e6b85c]/20 grid grid-cols-2 sm:grid-cols-4 gap-3 text-center sm:text-left">
          <div className="px-3 py-2 rounded-lg bg-[#241309]/55 border border-[#c9922c]/20">
            <div className="text-[11px] text-[#d8be94]">活跃项目</div>
            <div className="font-guild-mono text-lg font-bold text-[#fff4d6] mt-0.5">
              {metrics.activeProjects}
              <span className="text-xs font-normal text-[#c8aa7a] ml-1">/ {metrics.totalProjects}</span>
            </div>
          </div>
          <div className="px-3 py-2 rounded-lg bg-[#241309]/55 border border-[#c9922c]/20">
            <div className="text-[11px] text-[#d8be94]">招募中</div>
            <div className="font-guild-mono text-lg font-bold text-[#f8c164] mt-0.5">
              {metrics.recruitingProjects}
              <span className="text-xs font-normal text-[#c8aa7a] ml-1">个项目</span>
            </div>
          </div>
          <div className="px-3 py-2 rounded-lg bg-[#241309]/55 border border-[#c9922c]/20">
            <div className="text-[11px] text-[#d8be94]">可认领任务</div>
            <div className="font-guild-mono text-lg font-bold text-[#8ce0a8] mt-0.5">
              {metrics.availableQuests}
              <span className="text-xs font-normal text-[#c8aa7a] ml-1">
                ({metrics.goodFirstQuests} 新手友好)
              </span>
            </div>
          </div>
          <div className="px-3 py-2 rounded-lg bg-[#241309]/55 border border-[#c9922c]/20">
            <div className="text-[11px] text-[#d8be94]">活跃贡献者</div>
            <div className="font-guild-mono text-lg font-bold text-[#fff4d6] mt-0.5">
              {metrics.adventurers}
              {pendingCount > 0 && (
                <span className="text-[11px] font-sans font-semibold text-amber-300 ml-2">
                  · 已标记 {pendingCount}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </header>
  )
}
