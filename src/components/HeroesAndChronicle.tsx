import { ExternalLink, GitMerge, Tag, Award, Flame } from 'lucide-react'
import type { GuildAdventurer, TavernChronicleItem } from '../types/guild'
import { formatRelativeTime } from '../services/agentPrompt'
import { GuildBadgeChip } from './WaxSealBadge'

interface HeroesAndChronicleProps {
  adventurers: GuildAdventurer[]
  chronicle: TavernChronicleItem[]
}

export function HeroesAndChronicle({ adventurers, chronicle }: HeroesAndChronicleProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Adventurer Hall of Fame */}
      <section className="lg:col-span-7 parchment-sheet rounded-[5px] p-5 sm:p-6 pt-8 relative">
        <div className="brass-pin absolute -top-2.5 left-8" aria-hidden="true" />
        <div className="brass-pin absolute -top-2.5 right-8" aria-hidden="true" />

        <div className="flex items-center justify-between gap-3 pb-3 border-b-2 border-[#a78657]/50">
          <div>
            <h2 className="font-guild-serif text-xl font-bold text-[#24150b] flex items-center gap-2">
              <Award className="w-5 h-5 text-[#9e470c]" />
              公会冒险者名录（英雄榜）
            </h2>
            <p className="text-xs text-[#694d34] mt-0.5">
              遇到问题可以直接找对应项目的委托导师与活跃学长交流
            </p>
          </div>
          <span className="font-guild-mono text-xs px-2 py-1 rounded bg-[#5c3c1e]/10 text-[#4f3218]">
            {adventurers.length} 位在册
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {adventurers.map((adv, idx) => (
            <a
              key={adv.login}
              href={adv.url}
              target="_blank"
              rel="noreferrer"
              className="group block p-3.5 rounded bg-[#fff9ec]/70 hover:bg-[#fffdf6] border border-[#c3a575]/60 hover:border-[#9e470c]/60 transition shadow-sm"
            >
              <div className="flex items-start gap-3">
                <div className="relative shrink-0">
                  <img
                    src={adv.avatarUrl}
                    alt={adv.login}
                    className="w-11 h-11 rounded-full border-2 border-[#c9922c]/70 object-cover bg-[#5c432e]"
                  />
                  {idx < 3 && (
                    <span className="absolute -top-1.5 -left-1.5 w-5 h-5 rounded-full bg-[#9e1b2a] text-[#fff4d6] font-guild-mono text-[10px] font-bold flex items-center justify-center shadow">
                      {idx + 1}
                    </span>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-guild-mono text-sm font-bold text-[#24150b] group-hover:text-[#8f3f06] truncate">
                      @{adv.login}
                    </span>
                    <ExternalLink className="w-3.5 h-3.5 text-[#8c6b48] opacity-0 group-hover:opacity-100 transition shrink-0" />
                  </div>
                  {adv.title && (
                    <div className="font-guild-serif text-[11px] font-semibold text-[#8f3f06]">
                      {adv.title}
                    </div>
                  )}
                  <div className="font-guild-mono text-[11px] text-[#6d5137] mt-1">
                    {adv.mergedPrs} PR 合入 · {adv.commits} 提交
                  </div>
                </div>
              </div>

              {adv.badges.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-2.5">
                  {adv.badges.map((b) => (
                    <GuildBadgeChip key={b} badge={b} />
                  ))}
                </div>
              )}

              {adv.projects.length > 0 && (
                <div className="mt-2 pt-2 border-t border-dashed border-[#c3a575]/50 text-[11px] text-[#684c32] truncate">
                  活跃于：{adv.projects.join(' · ')}
                </div>
              )}
            </a>
          ))}
        </div>
      </section>

      {/* Right: Tavern Chronicle (Activity Pulse) */}
      <section className="lg:col-span-5 parchment-sheet rounded-[5px] p-5 sm:p-6 pt-8 relative">
        <div className="linen-tape absolute -top-2.5 left-1/2 -translate-x-1/2 w-20 h-5 rotate-1" aria-hidden="true" />

        <div className="flex items-center justify-between gap-2 pb-3 border-b-2 border-[#a78657]/50">
          <div>
            <h2 className="font-guild-serif text-xl font-bold text-[#24150b] flex items-center gap-2">
              <Flame className="w-5 h-5 text-[#9e1b2a]" />
              酒馆捷报 · 近期动态
            </h2>
            <p className="text-xs text-[#694d34] mt-0.5">
              实时记录协会最新合入的 PR 与版本发布，见证项目脉搏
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
                  <span>· {ev.type === 'release' ? '发布了新版本' : '完成了委托合入'}</span>
                </div>
              </a>
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}
