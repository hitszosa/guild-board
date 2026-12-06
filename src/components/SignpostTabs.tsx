import { Compass, ScrollText, Trophy } from 'lucide-react'
import type { GuildTab } from '../types/guild'

interface SignpostTabsProps {
  activeTab: GuildTab
  projectCount: number
  availableQuestCount: number
  adventurerCount: number
  onChange: (tab: GuildTab) => void
}

const TABS: Array<{
  id: GuildTab
  label: string
  subtitle: string
  icon: typeof Compass
}> = [
  { id: 'projects', label: '项目列表', subtitle: '浏览协会开源项目', icon: Compass },
  { id: 'quests', label: '任务广场', subtitle: '跨项目认领开放 Issue', icon: ScrollText },
  { id: 'heroes', label: '贡献者 & 动态', subtitle: '维护者名录与近期进展', icon: Trophy },
]

export function SignpostTabs({
  activeTab,
  projectCount,
  availableQuestCount,
  adventurerCount,
  onChange,
}: SignpostTabsProps) {
  const counts: Record<GuildTab, number> = {
    projects: projectCount,
    quests: availableQuestCount,
    heroes: adventurerCount,
  }

  return (
    <nav
      aria-label="项目看板视图切换"
      className="flex flex-wrap items-center justify-center sm:justify-start gap-3 mb-6"
    >
      {TABS.map((tab) => {
        const Icon = tab.icon
        const isActive = activeTab === tab.id
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            className={`group relative flex items-center gap-3 px-4 py-2.5 rounded-lg transition-all duration-200 cursor-pointer ${
              isActive
                ? 'wood-plaque-active -translate-y-0.5'
                : 'wood-plaque opacity-85 hover:opacity-100 hover:-translate-y-0.5'
            }`}
          >
            {/* Hanging brass nail dot */}
            <span className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-gradient-to-br from-[#ffe8a3] to-[#6e440d] border border-[#241208]" />

            <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#ffd77a]' : 'text-[#d9bd8c]'}`} />
            <div className="text-left">
              <div className="flex items-center gap-2">
                <span className="font-guild-serif text-sm font-bold tracking-wide">{tab.label}</span>
                <span
                  className={`font-guild-mono text-[11px] px-1.5 py-0.2 rounded ${
                    isActive
                      ? 'bg-[#ffd77a]/25 text-[#fff4d6]'
                      : 'bg-black/30 text-[#d9bd8c]'
                  }`}
                >
                  {counts[tab.id]}
                </span>
              </div>
              <div className="text-[11px] text-[#dec79f]/80 hidden sm:block">{tab.subtitle}</div>
            </div>
          </button>
        )
      })}
    </nav>
  )
}
