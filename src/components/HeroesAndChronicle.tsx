import { GitMerge, Tag, Award, Flame } from 'lucide-react'
import type { GuildAdventurer, TavernChronicleItem } from '../types/guild'
import { formatRelativeTime } from '../services/agentPrompt'
import { computeContributorRank } from '../utils/contributorRank'
import { GuildBadgeChip } from './WaxSealBadge'
import { OsaRankCrest } from './OsaRankCrest'

interface HeroesAndChronicleProps {
  adventurers: GuildAdventurer[]
  chronicle: TavernChronicleItem[]
  onSelectAdventurer?: (adv: GuildAdventurer) => void
}

export function HeroesAndChronicle({
  adventurers,
  chronicle,
  onSelectAdventurer,
}: HeroesAndChronicleProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Contributors & Maintainers with top-left stamped OSA emblem */}
      <section className="lg:col-span-7 parchment-sheet rounded-[5px] p-5 sm:p-6 pt-8 relative">
        <div className="brass-pin absolute -top-2.5 left-8" aria-hidden="true" />
        <div className="brass-pin absolute -top-2.5 right-8" aria-hidden="true" />

        <div className="flex items-center justify-between gap-3 pb-3 border-b-2 border-[#a78657]/50">
          <div>
            <h2 className="font-guild-serif text-xl font-bold text-[#24150b] flex items-center gap-2">
              <Award className="w-5 h-5 text-[#9e470c]" />
              贡献者与维护者
            </h2>
            <p className="text-xs text-[#694d34] mt-0.5">
              右上角 OSA 印章颜色对应贡献等级 · 点击卡片查看详细档案
            </p>
          </div>
          <span className="font-guild-mono text-xs px-2 py-1 rounded bg-[#5c3c1e]/10 text-[#4f3218] shrink-0">
            {adventurers.length} 位贡献者
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {adventurers.map((adv, idx) => {
            const rank = computeContributorRank(adv)
            return (
              <button
                key={adv.login}
                type="button"
                onClick={() => onSelectAdventurer?.(adv)}
                title={`@${adv.login} · ${rank.tier.code} (${rank.totalXp} XP)`}
                className="group relative overflow-hidden w-full text-left p-3.5 rounded bg-[#fff9ec]/80 hover:bg-[#fffdf6] border border-[#c3a575]/60 hover:border-[#9e470c]/70 transition shadow-sm cursor-pointer"
              >
                {/* Borderless OSA emblem stamped onto top-right corner */}
                <OsaRankCrest
                  level={rank.tier.level}
                  size={84}
                  className="pointer-events-none absolute -top-3.5 -right-3.5 rotate-12 opacity-[0.24] group-hover:opacity-[0.38] mix-blend-multiply transition-opacity"
                />

                <div className="relative flex items-start gap-3 pr-7">
                  {/* Avatar back on left */}
                  <div className="relative shrink-0">
                    <img
                      src={adv.avatarUrl}
                      alt={adv.login}
                      className="w-11 h-11 rounded-full border-2 object-cover bg-[#5c432e]"
                      style={{ borderColor: rank.tier.borderColor }}
                    />
                    {idx < 3 && (
                      <span className="absolute -top-1.5 -left-1.5 w-5 h-5 rounded-full bg-[#9e1b2a] text-[#fff4d6] font-guild-mono text-[10px] font-bold flex items-center justify-center shadow">
                        {idx + 1}
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="font-guild-mono text-sm font-bold text-[#24150b] group-hover:text-[#8f3f06] truncate">
                      @{adv.login}
                    </div>
                    <div className="font-guild-mono text-[11px] text-[#6d5137] mt-1">
                      {adv.mergedPrs} PR 合入 · {adv.commits} 提交
                    </div>

                    {/* Subtle XP Progress Bar */}
                    <div className="mt-2 flex items-center gap-2">
                      <div className="flex-1 h-1.5 rounded-full bg-[#4a2c17]/15 overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${rank.progressPct}%`,
                            backgroundColor: rank.tier.accentBg,
                          }}
                        />
                      </div>
                      <span className="font-guild-mono text-[10px] text-[#7c6146] shrink-0">
                        {rank.totalXp} XP
                      </span>
                    </div>
                  </div>
                </div>

                {adv.badges.length > 0 && (
                  <div className="relative flex flex-wrap gap-1 mt-2.5">
                    {adv.badges.map((b) => (
                      <GuildBadgeChip key={b} badge={b} />
                    ))}
                  </div>
                )}

                {adv.projects.length > 0 && (
                  <div className="relative mt-2 pt-2 border-t border-dashed border-[#c3a575]/50 text-[11px] text-[#684c32] truncate">
                    活跃于：{adv.projects.join(' · ')}
                  </div>
                )}
              </button>
            )
          })}
        </div>
      </section>

      {/* Right: Tavern Chronicle (Activity Pulse) */}
      <section className="lg:col-span-5 parchment-sheet rounded-[5px] p-5 sm:p-6 pt-8 relative">
        <div className="linen-tape absolute -top-2.5 left-1/2 -translate-x-1/2 w-20 h-5 rotate-1" aria-hidden="true" />

        <div className="flex items-center justify-between gap-2 pb-3 border-b-2 border-[#a78657]/50">
          <div>
            <h2 className="font-guild-serif text-xl font-bold text-[#24150b] flex items-center gap-2">
              <Flame className="w-5 h-5 text-[#9e1b2a]" />
              近期动态
            </h2>
            <p className="text-xs text-[#694d34] mt-0.5">
              自动同步协会各项目最新合入的 PR 与版本发布
            </p>
          </div>
        </div>

        <ol className="mt-4 space-y-3 relative before:content-[''] before:absolute before:left-[15px] before:top-2 before:bottom-2 before:w-[2px] before:bg-[#b59362]/45">
          {chronicle.map((ev) => (
            <li key={ev.id} className="relative pl-9">
              <span
                className={`absolute left-1.5 top-2 w-5 h-5 rounded-full flex items-center justify-center border shadow-sm ${
                  ev.type === 'release'
                    ? 'bg-[#a16207] text-[#fff6df] border-[#f5d083]'
                    : 'bg-[#1e5b45] text-[#ecfdf5] border-[#a7f3d0]'
                }`}
              >
                {ev.type === 'release' ? <Tag className="w-3 h-3" /> : <GitMerge className="w-3 h-3" />}
              </span>

              <a
                href={ev.url}
                target="_blank"
                rel="noreferrer"
                className="block p-3 rounded bg-[#fff9ec]/70 hover:bg-[#fffdf6] border border-[#c3a575]/55 hover:border-[#8f3f06]/55 transition"
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-[#8f3f06] truncate">{ev.projectName}</span>
                  <span className="font-guild-mono text-[#7c6146] shrink-0">
                    {formatRelativeTime(ev.timestamp)}
                  </span>
                </div>
                <div className="text-[13px] font-semibold text-[#24150b] mt-1 leading-snug">
                  {ev.title}
                </div>
                <div className="flex items-center gap-1.5 mt-2 text-[11px] text-[#694d34]">
                  <img
                    src={ev.actor.avatarUrl}
                    alt={ev.actor.login}
                    className="w-4 h-4 rounded-full object-cover bg-[#5c432e]"
                  />
                  <span className="font-guild-mono">@{ev.actor.login}</span>
                  <span>· {ev.type === 'release' ? '发布了新版本' : '合入了 PR'}</span>
                </div>
              </a>
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}
